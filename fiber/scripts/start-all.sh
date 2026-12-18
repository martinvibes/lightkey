#!/usr/bin/env bash
# Starts the three local Fiber nodes in the background. Logs go to fiber/nodes/<name>/node.log.
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
"$root/scripts/init-nodes.sh" >/dev/null

for name in issuer hub agent; do
  pidfile="$root/nodes/$name/node.pid"
  if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    echo "$name already running (pid $(cat "$pidfile"))"
    continue
  fi
  nohup "$root/scripts/start-node.sh" "$name" >"$root/nodes/$name/node.log" 2>&1 &
  echo $! >"$pidfile"
  echo "$name started (pid $!)"
done
echo "next: python3 -I $root/scripts/bootstrap.py"
