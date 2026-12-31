#!/bin/bash
# Exercise the macOS open-file check without activating a GUI or opening a catalog.
set -euo pipefail
scratch=$(mktemp -d "${TMPDIR:-/tmp}/ReadyPhoto focus.XXXXXX")
trap 'rm -rf "$scratch"' EXIT
{
  echo 'import Foundation'
  sed -n '/^func catalogIsOpen(/,/^}/p' scripts/minimize.swift
  cat <<'SWIFT'
let root = CommandLine.arguments[1]
let file = root + "/Lab test.lrcat"
let other = root + "/Other.lrcat"
for path in [file, other, other + ".lock"] {
    try Data().write(to: URL(fileURLWithPath: path))
}
let handle = try FileHandle(forReadingFrom: URL(fileURLWithPath: file))
precondition(!catalogIsOpen(getpid(),file))
try Data().write(to: URL(fileURLWithPath: file + ".lock"))
precondition(catalogIsOpen(getpid(),file))
precondition(!catalogIsOpen(getpid(),other))
precondition(!catalogIsOpen(getppid(),file))
try handle.close()
precondition(!catalogIsOpen(getpid(),file))
SWIFT
} > "$scratch/check.swift"
swift "$scratch/check.swift" "$scratch"
