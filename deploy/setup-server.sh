#!/usr/bin/env bash
# Sets up LightKey on a fresh Ubuntu 22.04 or 24.04 server: three Fiber nodes on
# CKB testnet, the web app, and HTTPS in front of it.
#
#   sudo ./deploy/setup-server.sh <hostname>
#
# <hostname> must resolve to this server. Without a domain, use the server's IP
# written with dashes plus .sslip.io, for example 203-0-113-7.sslip.io.
# Ports 80 and 443 must be open. Safe to re-run.
set -euo pipefail

host="${1:?usage: sudo ./deploy/setup-server.sh <hostname pointing at this server>}"
[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }
repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
user="${SUDO_USER:-root}"
as_user() { sudo -u "$user" -H "$@"; }
as_user test -w "$repo" || { echo "$user cannot write to $repo. Fix with: chown -R $user $repo" >&2; exit 1; }

echo "== packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates python3 gnupg openssl debian-keyring debian-archive-keyring apt-transport-https

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt >/etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

echo "== fiber nodes"
as_user "$repo/fiber/scripts/init-nodes.sh"

# One password encrypts the three node keys on disk. Generated once, readable by root only.
mkdir -p /etc/lightkey
if [ ! -f /etc/lightkey/env ]; then
  (umask 077 && echo "FIBER_SECRET_KEY_PASSWORD=$(openssl rand -hex 24)" >/etc/lightkey/env)
fi

for name in issuer hub agent; do
  cat >"/etc/systemd/system/lightkey-node-$name.service" <<UNIT
[Unit]
Description=LightKey Fiber node ($name)
After=network-online.target
Wants=network-online.target

[Service]
User=$user
EnvironmentFile=/etc/lightkey/env
ExecStart=$repo/fiber/scripts/start-node.sh $name
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
done
systemctl daemon-reload
systemctl enable --now lightkey-node-issuer lightkey-node-hub lightkey-node-agent

echo "== waiting for the nodes to answer"
for _ in $(seq 1 30); do
  if curl -fs -m 3 -X POST http://127.0.0.1:8257 -H 'content-type: application/json' \
       -d '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' >/dev/null; then break; fi
  sleep 2
done

echo "== funding and channels (a few minutes: faucet, then two on-chain channel opens)"
as_user python3 -I "$repo/fiber/scripts/bootstrap.py"
as_user python3 -I "$repo/fiber/scripts/smoke_test.py" --skip-failure-case

echo "== web app"
cd "$repo/app"
as_user npm ci
as_user npm run build
cat >/etc/systemd/system/lightkey-app.service <<UNIT
[Unit]
Description=LightKey web app
After=lightkey-node-issuer.service lightkey-node-hub.service lightkey-node-agent.service

[Service]
User=$user
WorkingDirectory=$repo/app
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=LIGHTKEY_DATA_DIR=$repo/app/data
ExecStart=/usr/bin/npm run start -- --hostname 127.0.0.1 --port 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable lightkey-app
systemctl restart lightkey-app

echo "== https"
cat >/etc/caddy/Caddyfile <<CADDY
$host {
	encode gzip
	reverse_proxy 127.0.0.1:3000
}
CADDY
systemctl reload caddy || systemctl restart caddy

echo
echo "LightKey is up at https://$host"
echo "logs: journalctl -u lightkey-app -f    |    journalctl -u lightkey-node-hub -f"
