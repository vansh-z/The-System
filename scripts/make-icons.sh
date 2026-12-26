#!/usr/bin/env bash
# Draws the app icon, the splash and the notification icon: a System window with its alert mark.
# Needs ImageMagick. Run it after a change here and commit the images.
set -euo pipefail
cd "$(dirname "$0")/../assets/images"

# The mark on a 108-unit square. Android may crop everything outside the middle 66 units.
mark() { # colour of the frame, colour of the "!"
  cat <<SVG
<g fill="none" stroke="$1" stroke-width="4.5" stroke-linejoin="miter">
  <path d="M32 44V32H44M64 32H76V44M76 64V76H64M44 76H32V64"/>
</g>
<path fill="$2" d="M50 38H58L56.4 60H51.6ZM50.5 63.5H57.5V70.5H50.5Z"/>
SVG
}
draw() { # file, size, viewBox, content
  printf '<svg xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" viewBox="%s">%s</svg>' "$2" "$2" "$3" "$4" |
    magick -background none svg:- -strip "PNG32:$1"
}
back='<defs><radialGradient id="g"><stop offset="0" stop-color="#0F2A52"/><stop offset="1" stop-color="#03060D"/></radialGradient></defs><rect width="108" height="108" fill="url(#g)"/>'
blue="$(mark '#2F80FF' '#7CC4FF')"
white="$(mark '#FFFFFF' '#FFFFFF')"

draw android-icon-background.png 512 '0 0 108 108' "$back"
draw android-icon-foreground.png 512 '0 0 108 108' "$blue"
draw android-icon-monochrome.png 432 '0 0 108 108' "$white"
draw icon.png 1024 '18 18 72 72' "$back$blue"
draw favicon.png 48 '18 18 72 72' "$back$blue"
draw splash-icon.png 228 '28 28 52 52' "$blue"
draw notification-icon.png 96 '28 28 52 52' "$white"
