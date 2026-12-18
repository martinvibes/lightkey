# Putting the demo on a server

The demo needs a machine that stays on, because the three Fiber nodes hold channel state and must be reachable when someone presses "Sell". A small Ubuntu server is enough: Ubuntu 22.04 or 24.04, ports 80 and 443 open, and 2 GB of memory. The nodes use about 25 MB each; the memory is for building the web app.

`setup-server.sh` has not yet been run on a real server. Read its output as it goes.

## Steps

1. Copy the repository to the server, for example into `/opt/lightkey`.

2. Pick the hostname. With a domain, point an A record at the server. Without one, use the server's IP address written with dashes, followed by `.sslip.io`. A server at 203.0.113.7 becomes `203-0-113-7.sslip.io`.

3. Run the setup:

   ```sh
   cd /opt/lightkey
   sudo ./deploy/setup-server.sh 203-0-113-7.sslip.io
   ```

   It installs Node.js 22 and Caddy, downloads the Fiber node (checksum verified), creates the issuer, hub and agent nodes, claims testnet CKB from the faucet, opens the two channels, runs the smoke test, builds the web app and puts HTTPS in front of it. Opening the channels takes a few minutes because each one waits for confirmations on CKB testnet. The script is safe to run again.

4. Open `https://<hostname>` and sell a bundle.

## What it leaves running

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

## Things to know

- The password that encrypts the node keys on disk is generated once into `/etc/lightkey/env`, readable by root only. The keys themselves are in `fiber/nodes/<name>/ckb/key`. These are testnet keys holding faucet coins.
- Kits and sales are stored in `app/data/lightkey.sqlite`. Deleting that file resets the demo's records, but not the channel balances.
- The demo is open to anyone with the link. Every visitor spends the same agent float, and anyone can press the "cut the issuer off" switch, which heals itself after 90 seconds. There is no login and no rate limit.
