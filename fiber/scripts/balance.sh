#!/usr/bin/env bash
# Prints each node's on-chain CKB balance (testnet).
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
for n in issuer hub agent; do
  args=$("$root/scripts/rpc.sh" "$n" node_info | python3 -I -c 'import sys,json; print(json.load(sys.stdin)["result"]["default_funding_lock_script"]["args"])')
  cap=$(curl -s -m 30 -X POST https://testnet.ckbapp.dev/ -H 'content-type: application/json' \
    -d "{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"get_cells_capacity\",\"params\":[{\"script\":{\"code_hash\":\"0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8\",\"hash_type\":\"type\",\"args\":\"$args\"},\"script_type\":\"lock\"}]}" \
    | python3 -I -c 'import sys,json; r=json.load(sys.stdin).get("result"); print(int(r["capacity"],16)/1e8 if r else 0)')
  echo "$n: $cap CKB"
done
