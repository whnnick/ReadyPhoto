#!/bin/bash
# Wrap a local alpha or beta payload for the current user only.
set -euo pipefail
cd "${1:?build directory}"
version=${2:?numeric package version}
[[ $version =~ ^0\.9\.[0-9]+$ ]]
test ! -e ReadyPhoto-User.pkg
pkgbuild --root darwin-arm64 --identifier local.readyphoto.beta --version "$version" \
  --install-location '/Library/Application Support/ReadyPhotoBeta' --ownership preserve Core.pkg
productbuild --synthesize --package Core.pkg distribution.xml
sed -i '' 's/hostArchitectures="x86_64,arm64"/hostArchitectures="arm64"/' distribution.xml
grep -q 'hostArchitectures="arm64"' distribution.xml
sed -i '' '/<installer-gui-script /a\
    <domains enable_anywhere="false" enable_currentUserHome="true" enable_localSystem="false"/>
' distribution.xml
productbuild --distribution distribution.xml --package-path . ReadyPhoto-User.pkg
