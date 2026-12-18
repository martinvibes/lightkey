# Hosting the demo

The demo needs a machine that stays on, because the three Fiber nodes hold channel state and must be reachable when someone presses "Sell". There are two ways to run it: one container on Railway, which is how the public demo is hosted, or your own Ubuntu server.

## Railway

The [Dockerfile](../Dockerfile) builds one image with the web app and the Fiber node binary (downloaded and checked against the release checksum). [railway/entrypoint.sh](railway/entrypoint.sh) starts the web app and the issuer, hub and agent nodes, claims testnet CKB from the faucet, opens the two channels, and restarts any node that exits. Node keys, channel state and the sales database are kept on a volume mounted at `/data`, so they survive restarts and redeploys.

With the [Railway CLI](https://docs.railway.com/guides/cli) logged in, from the repository root:

```sh
railway init --name lightkey
railway add --service lightkey --variables "PORT=3000" --variables "RAILWAY_DEPLOYMENT_DRAINING_SECONDS=25"
railway service link lightkey
railway volume add --mount-path /data
railway up --service lightkey --ci
railway domain --service lightkey --port 3000
```

The page answers as soon as the container starts. Sales work once the channels are open, which took about four minutes on the first start: the faucet pays out in seconds, and each channel waits for confirmations on CKB testnet. Later starts find the channels on the volume and are ready in under a minute.

To ship new code, run `railway up --service lightkey --ci` again. The running container is stopped before the new one starts, because only one container can hold the volume, so the demo is away for about half a minute.

```sh
railway logs --service lightkey                       # container log; setup progress is prefixed [setup]
railway ssh --service lightkey tail -n 50 /data/logs/hub.log   # one node's own log
```

What is on the volume:

| Path | What it is |
| --- | --- |
| `/data/nodes` | The three nodes' keys and channel state |
| `/data/key-password` | The password that encrypts the node keys on disk, generated on first start |
| `/data/app` | The kits and sales database |
| `/data/logs` | Node logs, trimmed when they pass 20 MB |

Things to know on Railway:

- Run one replica only. Two containers cannot share the channel state.
- Deleting the volume deletes the node keys, so the channels and the faucet coins behind them are gone. The next start then begins again from the faucet.
- The first start depends on the public testnet faucet. If it refuses, the container keeps retrying every minute and says so in the log.
- This was checked on Railway on 18 December 2026: a first start from an empty volume, a sale, the outage switch, and a redeploy that kept the channels and the float.

## Your own Ubuntu server

A small Ubuntu server is enough: Ubuntu 22.04 or 24.04, ports 80 and 443 open, and 2 GB of memory. The nodes use about 25 MB each; the memory is for building the web app.

`setup-server.sh` has not yet been run on a real server. Read its output as it goes.

### Steps

1. Copy the repository to the server, for example into `/opt/lightkey`.

2. Pick the hostname. With a domain, point an A record at the server. Without one, use the server's IP address written with dashes, followed by `.sslip.io`. A server at 203.0.113.7 becomes `203-0-113-7.sslip.io`.

3. Run the setup:

   ```sh
   cd /opt/lightkey
   sudo ./deploy/setup-server.sh 203-0-113-7.sslip.io
   ```

   It installs Node.js 22 and Caddy, downloads the Fiber node (checksum verified), creates the issuer, hub and agent nodes, claims testnet CKB from the faucet, opens the two channels, runs the smoke test, builds the web app and puts HTTPS in front of it. Opening the channels takes a few minutes because each one waits for confirmations on CKB testnet. The script is safe to run again.

4. Open `https://<hostname>` and sell a bundle.

### What it leaves running

| Service | What it is |
| --- | --- |
| `lightkey-node-issuer`, `lightkey-node-hub`, `lightkey-node-agent` | The three Fiber nodes, listening on localhost only |
| `lightkey-app` | The web app, on 127.0.0.1:3000 |
| `caddy` | HTTPS for the hostname, forwarding to the app |

All of them restart on failure and on reboot. The nodes save each other's address and reconnect on their own, and the web app redials any link it finds missing.

```sh
journalctl -u lightkey-app -f          # web app log
journalctl -u lightkey-node-hub -f     # one node's log
sudo systemctl restart lightkey-app    # after pulling new code: cd app && npm ci && npm run build first
```

## Things to know on either host

- These are testnet keys holding faucet coins. On the Ubuntu server the password that encrypts them on disk is generated once into `/etc/lightkey/env`, readable by root only, and the keys are in `fiber/nodes/<name>/ckb/key`.
- Kits and sales are stored in `lightkey.sqlite`, under `app/data` on the server and `/data/app` on Railway. Deleting that file resets the demo's records, but not the channel balances.
- The demo is open to anyone with the link. Every visitor spends the same agent float, and anyone can press the "cut the issuer off" switch, which heals itself after 90 seconds. There is no login and no rate limit.
