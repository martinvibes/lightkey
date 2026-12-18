#!/usr/bin/env bash
# Runs the whole demo in one container: the three Fiber nodes, the web app,
# and the one-time funding and channel setup.
#
# Everything that must survive a restart (node keys, channel state, the sales
# database) lives under $LIGHTKEY_STATE_DIR, which should be a mounted volume.
# Without a volume it still runs, but every restart starts from zero.
set -uo pipefail

root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
state="${LIGHTKEY_STATE_DIR:-/data}"
export PORT="${PORT:-3000}"
nodes=(issuer hub agent)

say() { echo "[lightkey] $*"; }

mkdir -p "$state/nodes" "$state/app" "$state/logs"

# A seed is a tarball of ready nodes (keys, channel state, key password). It is
# only ever unpacked onto an empty volume, and is never part of the repository.
seed="$root/deploy/railway/seed.tgz"
if [ -f "$seed" ] && [ -z "$(ls -A "$state/nodes")" ]; then
  say "empty volume: unpacking the node seed"
  tar -xzf "$seed" -C "$state"
fi

# The scripts expect the nodes next to them; keep the real files on the volume.
rm -rf "$root/fiber/nodes"
ln -s "$state/nodes" "$root/fiber/nodes"
export LIGHTKEY_DATA_DIR="$state/app"

# One password encrypts the three node keys on disk. Made once, kept on the volume.
if [ -z "${FIBER_SECRET_KEY_PASSWORD:-}" ]; then
  [ -f "$state/key-password" ] || (umask 077 && openssl rand -hex 24 >"$state/key-password")
  FIBER_SECRET_KEY_PASSWORD="$(cat "$state/key-password")"
fi
export FIBER_SECRET_KEY_PASSWORD

if ! "$root/fiber/scripts/init-nodes.sh" | sed 's/^/[lightkey] /'; then
  say "could not prepare the node directories"
  exit 1
fi

declare -A pid
setup=""
web=""
stop() {
  say "stopping"
  kill $setup $web "${pid[@]}" 2>/dev/null
  wait
  exit "${1:-0}"
}
trap 'stop 0' TERM INT

# The page is up straight away; it shows the links as down until setup is done.
cd "$root/app"
node_modules/.bin/next start --hostname 0.0.0.0 --port "$PORT" &
web=$!
say "web app started on port $PORT (pid $web)"

start_node() {
  "$root/fiber/scripts/start-node.sh" "$1" >>"$state/logs/$1.log" 2>&1 &
  pid[$1]=$!
  say "node $1 started (pid ${pid[$1]})"
}
# One at a time: every node asks the public CKB endpoint for the same contract
# cells as it starts, and three at once can get one of them refused.
for name in "${nodes[@]}"; do
  start_node "$name"
  sleep 3
done

# Funding and channels. Safe to repeat, so it runs on every start and retries
# until it succeeds: a few minutes the first time, seconds afterwards.
(
  answers() { curl -fs -m 3 -X POST "http://127.0.0.1:$1" -H 'content-type: application/json' -d '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' >/dev/null; }
  for _ in $(seq 1 60); do
    if answers 8237 && answers 8247 && answers 8257; then break; fi
    sleep 2
  done
  attempt=1
  until python3 -I "$root/fiber/scripts/bootstrap.py" 2>&1 | sed -u 's/^/[setup] /'; [ "${PIPESTATUS[0]}" = 0 ]; do
    say "setup attempt $attempt did not finish; trying again in a minute"
    attempt=$((attempt + 1))
    sleep 60
  done
  say "setup finished: agent -> hub -> issuer is ready"
) &
setup=$!

tick=0
while true; do
  sleep 5 &
  wait $!
  if ! kill -0 "$web" 2>/dev/null; then
    say "the web app exited; stopping so the platform restarts the container"
    stop 1
  fi
  for name in "${nodes[@]}"; do
    if ! kill -0 "${pid[$name]}" 2>/dev/null; then
      say "node $name exited; its last lines:"
      tail -n 8 "$state/logs/$name.log" | sed "s/^/[$name] /"
      start_node "$name"
    fi
  done
  # Keep the node logs from filling the volume.
  tick=$((tick + 1))
  if [ $((tick % 120)) = 0 ]; then
    for name in "${nodes[@]}"; do
      log="$state/logs/$name.log"
      if [ "$(stat -c %s "$log" 2>/dev/null || echo 0)" -gt 20000000 ]; then
        tail -c 2000000 "$log" >"$log.keep" && cat "$log.keep" >"$log" && rm -f "$log.keep"
      fi
    done
  fi
done
