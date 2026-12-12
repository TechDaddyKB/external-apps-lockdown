#!/bin/sh
# Builds single-file programs with Bun. Usage: sh scripts/build.sh [target...]
# Targets: windows-x64 linux-x64 linux-arm64 macos-arm64 macos-x64
set -eu
cd "$(dirname "$0")/.."
TARGETS="${*:-windows-x64 linux-x64 linux-arm64 macos-arm64 macos-x64}"
mkdir -p dist
for t in $TARGETS; do
  case "$t" in
    windows-x64) bt=bun-windows-x64; out=dist/ExternalAppsLockdown-windows.exe ;;
    linux-x64)   bt=bun-linux-x64;   out=dist/ExternalAppsLockdown-linux-x64 ;;
    linux-arm64) bt=bun-linux-arm64; out=dist/ExternalAppsLockdown-linux-arm64 ;;
    macos-arm64) bt=bun-darwin-arm64; out=dist/ExternalAppsLockdown-mac-apple-silicon ;;
    macos-x64)   bt=bun-darwin-x64;  out=dist/ExternalAppsLockdown-mac-intel ;;
    *) echo "Unknown target: $t" >&2; exit 1 ;;
  esac
  echo "Building $out"
  bun build src/index.js --compile --minify --target="$bt" --outfile "$out"
done
