#!/bin/bash
# Inspect locally built packages on macOS without installing either one.
set -euo pipefail
build=${1:?pass the absolute directory printed by package-lab.mjs}
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ReadyPhoto check.XXXXXX")
trap 'rm -rf "$scratch"' EXIT
pkgutil --expand-full "$build/ReadyPhoto-User.pkg" "$scratch/mac"
test "$(installer -dominfo -pkg "$build/ReadyPhoto-User.pkg")" = CurrentUserHomeDirectory
grep -Fq 'hostArchitectures="arm64"' "$scratch/mac/Distribution"
mac="$scratch/mac/Core.pkg/Payload"
for entry in "ReadyPhoto — MIT" "@img/sharp-libvips-darwin-arm64" "@modelcontextprotocol/server" "zod " "sharp " "exifr ";do grep -Fq "$entry" "$mac/Notices.txt";done
diff -qr "$build/darwin-arm64" "$mac"
version="0.9.$(sed -nE 's/.*build = ([0-9]+).*/\1/p' plugin/ReadyPhoto.lrplugin/Info.lua)"
grep -Fq "version=\"$version\"" "$scratch/mac/Core.pkg/PackageInfo"
grep -Fq 'install-location="/Library/Application Support/ReadyPhotoBeta"' "$scratch/mac/Core.pkg/PackageInfo"
test ! -e "$scratch/mac/Core.pkg/Scripts"
if [[ ${2:-} == --mac-only ]]; then
  test ! -e "$build/ReadyPhoto.msi"
else
  msi="$build/ReadyPhoto.msi"
  msiextract -C "$scratch" "$msi" >/dev/null
  win="$scratch/ReadyPhotoLab"
  diff -qr "$build/win32-x64" "$win"
  msiinfo suminfo "$msi" | grep -F 'Template: x64;'
  msiinfo export "$msi" Property | tr -d '\r' | grep -Fx $'ProductVersion\t'"$version"
  msiinfo export "$msi" Component | awk -F '\t' 'NR>3 && $4!=256 {exit 1} END {if(NR<=3) exit 1}'
  for file in "$win/readyphoto.exe" "$win"/lib/*; do
    file "$file" | grep -E 'PE32\+.*x86-64'
  done
fi
for file in "$mac/readyphoto" "$mac/minimize" "$mac/photo-analysis" "$mac"/*/lib/*; do
  codesign --verify --strict "$file"
  file "$file" | grep 'arm64'
  otool -L "$file" | awk 'NR>1 && $1 !~ /^(@rpath|\/System|\/usr\/lib)\// {exit 1}'
done
node tests/packaged.mjs "$mac/readyphoto"
# Only whitelisted global attributes may reach a personal tone preset.
"$mac/photo-analysis" tone <<'XML' > "$scratch/tones.json"
<rdf:Description xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" crs:Shadows2012="+11" crs:Exposure2012="+0.30" crs:Texture="+25"/>
XML
node -e "require('node:assert/strict').deepEqual(require(process.argv[1]),{exposure:0.3,shadows:11})" "$scratch/tones.json"
if echo '<!DOCTYPE data><data/>' | "$mac/photo-analysis" tone; then exit 1; fi
# Preserve unsupported restrictions as field names only, with no private values.
"$mac/photo-analysis" xmp <<'XML' > "$scratch/preflight.json"
<rdf:Description xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" crs:WhiteBalance="Custom" crs:Temperature="5200" crs:Tint="5" crs:CameraModelRestriction="camera" crs:CameraProfile="custom" crs:ParametricShadowSplit="20" crs:ParametricHighlightSplit="80"><crs:ParametricMidtoneSplit>50</crs:ParametricMidtoneSplit><crs:MaskGroupBasedCorrections><rdf:Seq/></crs:MaskGroupBasedCorrections></rdf:Description>
XML
node -e "require('node:assert/strict').deepEqual(require(process.argv[1]),{Temperature:5200,Tint:5,CameraModelRestriction:null,CameraProfile:null,ParametricShadowSplit:20,ParametricHighlightSplit:80,ParametricMidtoneSplit:50,MaskGroupBasedCorrections:null})" "$scratch/preflight.json"
"$mac/photo-analysis" xmp <<'XML' > "$scratch/merged.json"
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/">
<rdf:Description crs:AutoLateralCA="True" crs:HasCrop="True" crs:CropLeft="0.1" crs:CropTop="0.1"/>
<rdf:Description crs:CropRight="0.9" crs:CropBottom="0.9"><crs:Texture>12</crs:Texture></rdf:Description>
</rdf:RDF>
XML
node -e "require('node:assert/strict').deepEqual(require(process.argv[1]),{AutoLateralCA:1,CropLeft:0.1,CropTop:0.1,CropRight:0.9,CropBottom:0.9,Texture:12})" "$scratch/merged.json"
if "$mac/photo-analysis" xmp <<'XML'
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/">
<rdf:Description crs:Texture="10"/><rdf:Description crs:Texture="20"/></rdf:RDF>
XML
then exit 1; fi
