#!/usr/bin/env bash
# Stops the nodes started by start-all.sh.
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
for name in issuer hub agent; do
  pidfile="$root/nodes/$name/node.pid"
  if [ -f "$pidfile" ] && kill "$(cat "$pidfile")" 2>/dev/null; then echo "$name stopped"; else echo "$name was not running"; fi
  rm -f "$pidfile"
done
