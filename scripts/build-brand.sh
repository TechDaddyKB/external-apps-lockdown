#!/bin/sh
# Regenerates every icon and image from brand/icon.svg and brand/social-preview.html.
# Needs rsvg-convert, ImageMagick (magick) and Chromium or Chrome. Run after changing the icon.
set -eu
cd "$(dirname "$0")/.."
svg=brand/icon.svg
for s in 512 256; do rsvg-convert -w $s -h $s $svg -o brand/icon-$s.png; done
# Windows program icon (several sizes in one .ico)
for s in 16 24 32 48 64 128 256; do rsvg-convert -w $s -h $s $svg -o /tmp/eal-ico-$s.png; done
magick /tmp/eal-ico-16.png /tmp/eal-ico-24.png /tmp/eal-ico-32.png /tmp/eal-ico-48.png /tmp/eal-ico-64.png /tmp/eal-ico-128.png /tmp/eal-ico-256.png brand/icon.ico
rm -f /tmp/eal-ico-*.png
# Website icons
cp $svg site/icon.svg
rsvg-convert -w 32 -h 32 $svg -o site/favicon-32.png
rsvg-convert -w 64 -h 64 $svg -o site/favicon-64.png
rsvg-convert -w 180 -h 180 $svg -o site/apple-touch-icon.png
# Social preview (1280x640) for GitHub and link previews
browser=$(command -v chromium || command -v google-chrome-stable || command -v google-chrome)
"$browser" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1280,640 \
  --screenshot="$PWD/brand/social-preview.png" "file://$PWD/brand/social-preview.html" >/dev/null 2>&1
cp brand/social-preview.png site/social.png
echo "Brand assets rebuilt."
