#!/bin/bash
# Remove only an unchanged user-domain installation. Keep user data and exports.
set -euo pipefail
id=local.readyphoto.beta
path='Library/Application Support/ReadyPhotoBeta'
dst="$HOME/$path"
pkg=${1:?supply the installed ReadyPhoto-User.pkg}
[[ $EUID != 0 && -d "$dst" && ! -L "$dst" && $(cd "$dst" && pwd -P) == "$dst" ]]
if pgrep -x 'Adobe Lightroom Classic' >/dev/null || pgrep -x readyphoto >/dev/null; then
  echo "Quit Lightroom and ReadyPhoto first." >&2
  exit 1
fi
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ReadyPhoto-remove.XXXXXX")
trap 'if [[ -e "$scratch/removed" ]]; then echo "Preserved files in $scratch/removed" >&2; else rm -rf "$scratch"; fi' EXIT
pkgutil --volume "$HOME" --pkg-info "$id" > "$scratch/receipt"
grep -Fx "location: $path" "$scratch/receipt"
version=$(awk '/^version: /{print $2}' "$scratch/receipt")
pkgutil --expand-full "$pkg" "$scratch/mac"
core="$scratch/mac/Core.pkg"
grep -Fq "identifier=\"$id\"" "$core/PackageInfo"
grep -Fq "version=\"$version\"" "$core/PackageInfo"
test -f "$core/Payload/readyphoto"
find "$dst" "$core/Payload" ! -type f ! -type d -print > "$scratch/extra"
test ! -s "$scratch/extra"
# Revealing the plug-in in Finder creates a desktop settings file.
if [[ -f "$dst/.DS_Store" && ! -e "$core/Payload/.DS_Store" ]] &&
   [[ $(/usr/bin/file -b "$dst/.DS_Store") == "Apple Desktop Services Store" ]]; then
  cp "$dst/.DS_Store" "$core/Payload/.DS_Store"
fi
diff -qr "$core/Payload" "$dst"
mv "$dst" "$scratch/removed"
if ! diff -qr "$core/Payload" "$scratch/removed" || ! pkgutil --volume "$HOME" --forget "$id"; then
  [[ -e "$dst" ]] || mv "$scratch/removed" "$dst"
  exit 1
fi
rm -rf "$scratch/removed"
