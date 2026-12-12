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
  if [ "$t" = windows-x64 ]; then
    # Icon and file details shown by Windows (Properties, and the "protected your PC" screen).
    version=$(node -p "require('./package.json').version")
    bun build src/index.js --compile --minify --target="$bt" --outfile "$out" \
      --windows-icon=brand/icon.ico --windows-title="External Apps Lockdown" \
      --windows-publisher="Tech Daddy Digital" --windows-version="$version.0" \
      --windows-description="Turns off Discord's Use External Apps permission to stop image raids"
  else
    bun build src/index.js --compile --minify --target="$bt" --outfile "$out"
  fi
done
