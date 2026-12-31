#!/bin/bash
# Assemble a fresh local kit only after verify-packages.sh has passed.
set -euo pipefail
build=${1:?verified build folder}
out=${2:?new output directory}
test -f "$build/ReadyPhoto-User.pkg"
mkdir "$out"
cp "$build/ReadyPhoto-User.pkg" README.md README.zh-CN.md scripts/{readyphotoctl,connect-codex.command,uninstall-user.sh} "$out/"
cd "$out"
chmod +x readyphotoctl connect-codex.command
shasum -a 256 ReadyPhoto-User.pkg README.md README.zh-CN.md readyphotoctl connect-codex.command uninstall-user.sh > SHA256SUMS
shasum -a 256 -c SHA256SUMS
test "$(find . -mindepth 1 -maxdepth 1 | wc -l)" -eq 7
