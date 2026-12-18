#!/usr/bin/env bash
# JSON-RPC helper: rpc.sh issuer|hub|agent <method> ['<params object as JSON>']
set -euo pipefail

node="${1:?usage: rpc.sh issuer|hub|agent <method> [params-json]}"
method="${2:?method required}"
params="${3:-}"

case "$node" in
  issuer) port=8237 ;;
  hub) port=8247 ;;
  agent) port=8257 ;;
  *) echo "unknown node: $node" >&2; exit 1 ;;
esac

if [ -n "$params" ]; then body="{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"$method\",\"params\":[$params]}"
else body="{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"$method\",\"params\":[]}"; fi

curl -s -m 30 -X POST "http://127.0.0.1:$port" -H 'content-type: application/json' -d "$body"
echo
