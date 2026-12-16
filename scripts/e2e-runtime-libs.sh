#!/usr/bin/env bash
# Electron's runtime libraries, Xvfb and a window manager for e2e on a CI runner.
# The runner image already carries most of them, so only the missing ones are
# installed, and the package lists are refreshed only if that install fails.
# openbox is NOT optional: unmanaged, the window takes a different width.
set -euo pipefail

PACKAGES=(
  libgtk-3-0 libnotify4 libnss3 libxss1 libxtst6 libatspi2.0-0
  libdrm2 libgbm1 libasound2 libx11-xcb1 libxcb-dri3-0 libsecret-1-0 xvfb
  openbox
)

missing=()
for package in "${PACKAGES[@]}"; do
  dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -q 'install ok installed' || missing+=("$package")
done

if [ "${#missing[@]}" -eq 0 ]; then
  echo "e2e runtime libraries: all present"
  exit 0
fi

echo "e2e runtime libraries: installing ${missing[*]}"
install() { sudo apt-get install -y --no-install-recommends "${missing[@]}"; }
install || { sudo apt-get update && install; }
