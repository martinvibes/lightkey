#!/usr/bin/env bash
# Starts one local Fiber node in the foreground: start-node.sh issuer|hub|agent
set -euo pipefail

name="${1:?usage: start-node.sh issuer|hub|agent}"
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
dir="$root/nodes/$name"
[ -f "$dir/config.yml" ] || { echo "run init-nodes.sh first" >&2; exit 1; }

# Password that encrypts the node key on disk. Local demo value; override in the environment.
export FIBER_SECRET_KEY_PASSWORD="${FIBER_SECRET_KEY_PASSWORD:-lightkey-local-demo}"
export RUST_LOG="${RUST_LOG:-info}"

exec "$root/dist/v0.10.1/fnn" -c "$dir/config.yml" -d "$dir"
