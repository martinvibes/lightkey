#!/usr/bin/env bash
# Downloads the official Fiber Network Node v0.10.1 for this machine and
# checks it against the checksum GitHub publishes for the release.
set -euo pipefail

version="v0.10.1"
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
dest="$root/dist/$version"

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64)   asset="fnn_${version}-aarch64-darwin-portable.tar.gz"; sum="8562ae74db9182412f1bc5032f490a061b63aae22d9ce9038d0bfed340f518c8" ;;
  Darwin-x86_64)  asset="fnn_${version}-x86_64-darwin-portable.tar.gz";  sum="cf61e8023aca89d19b02a4a5d8faf328715501c9076a9cde7322c8402bf05be2" ;;
  Linux-aarch64)  asset="fnn_${version}-aarch64-linux-portable.tar.gz";  sum="015241859f52abfd3d3c3debb4081f879b97fca73700ec007488c1468e34e06b" ;;
  Linux-x86_64)   asset="fnn_${version}-x86_64-linux-portable.tar.gz";   sum="a60206ba5f7056ba939cb889c9468f9892f9279c4e735ff3cdd555a692586bd7" ;;
  *) echo "no prebuilt fnn for $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

if [ -x "$dest/fnn" ]; then
  echo "fnn already present: $("$dest/fnn" --version)"
  exit 0
fi

mkdir -p "$dest"
cd "$dest"
echo "downloading $asset (about 23 MB)"
curl -fsSL --retry 3 -o "$asset" "https://github.com/nervosnetwork/fiber/releases/download/$version/$asset"

if command -v sha256sum >/dev/null; then actual="$(sha256sum "$asset" | cut -d' ' -f1)"
else actual="$(shasum -a 256 "$asset" | cut -d' ' -f1)"; fi
if [ "$actual" != "$sum" ]; then
  echo "checksum mismatch for $asset: expected $sum, got $actual" >&2
  rm -f "$asset"
  exit 1
fi

tar -xzf "$asset"
rm -f "$asset"
echo "installed: $("$dest/fnn" --version)"
