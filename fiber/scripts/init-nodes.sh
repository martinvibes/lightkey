#!/usr/bin/env bash
# Creates three local Fiber node directories (issuer, hub, agent) on CKB testnet.
# Safe to re-run: existing keys and stores are left alone.
set -euo pipefail

root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
dist="$root/dist/v0.10.1"
nodes="$root/nodes"

[ -f "$dist/config/testnet/config.yml" ] || "$root/scripts/fetch-fnn.sh"

# name:p2p_port:rpc_port
specs=("issuer:8238:8237" "hub:8248:8247" "agent:8258:8257")

for spec in "${specs[@]}"; do
  IFS=: read -r name p2p rpc <<<"$spec"
  dir="$nodes/$name"
  mkdir -p "$dir/ckb"

  if [ ! -f "$dir/ckb/key" ]; then
    (umask 077 && openssl rand -hex 32 >"$dir/ckb/key")
    echo "generated key for $name"
  fi

  python3 -I - "$dist/config/testnet/config.yml" "$dir/config.yml" "$name" "$p2p" "$rpc" <<'PY'
import re, sys
src, dst, name, p2p, rpc = sys.argv[1:6]
text = open(src).read()

# P2P: local only, own port.
text = text.replace('listening_addr: "/ip4/0.0.0.0/tcp/8228"',
                    f'listening_addr: "/ip4/127.0.0.1/tcp/{p2p}"', 1)
# Name shown in the network graph.
text = text.replace('  # announced_node_name: "my-fiber-node"',
                    f'  announced_node_name: "lightkey-{name}"', 1)
# Isolated demo network: no public bootnodes.
text, n = re.subn(r'  bootnode_addrs:\n(?:    - .*\n)+', '  bootnode_addrs: []\n', text, count=1)
assert n == 1, "bootnode_addrs block not found"
# RPC: own port, localhost only.
assert 'listening_addr: "127.0.0.1:8227"' in text
text = text.replace('listening_addr: "127.0.0.1:8227"',
                    f'listening_addr: "127.0.0.1:{rpc}"', 1)
open(dst, "w").write(text)
PY
  echo "$name: p2p 127.0.0.1:$p2p, rpc 127.0.0.1:$rpc -> $dir"
done
