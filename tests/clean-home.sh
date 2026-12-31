#!/bin/bash
# Real PKG payload and Codex CLI. No Installer receipt or new macOS account.
set -euo pipefail
umask 077
kit=$(cd "${1:?pass the local kit directory}" && pwd -P)
cli=$(command -v codex)
node=$(command -v node)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/ReadyPhoto first use.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
tmp=$(cd "$tmp" && pwd -P)
export HOME="$tmp/new home" CODEX_HOME="$tmp/new home/.codex"
mkdir -p "$CODEX_HOME" "$tmp/bin"
ln -s "$cli" "$tmp/bin/codex"
# Suppress only the final Finder reveal.
printf '#!/bin/bash\ntest "$1" = -R && test -d "$2"\n' > "$tmp/bin/open"
chmod +x "$tmp/bin/open"
export PATH="$tmp/bin:/usr/bin:/bin:/usr/sbin:/sbin"
(cd "$kit"; shasum -a 256 -c SHA256SUMS)
pkgutil --expand-full "$kit/ReadyPhoto-User.pkg" "$tmp/pkg"
test "$(installer -dominfo -pkg "$kit/ReadyPhoto-User.pkg")" = CurrentUserHomeDirectory
core="$tmp/pkg/Core.pkg"
location=$(xmllint --xpath 'string(/pkg-info/@install-location)' "$core/PackageInfo")
test "$location" = '/Library/Application Support/ReadyPhotoBeta'
test ! -e "$core/Scripts"
app="$HOME$location"
ditto "$core/Payload" "$app"
diff -qr "$core/Payload" "$app"
register() {
  env -i HOME="$HOME" CODEX_HOME="$CODEX_HOME" PATH="$PATH" /bin/bash "$kit/connect-codex.command"
}
test ! -e "$CODEX_HOME/config.toml"
register <<< 3
codex mcp get readyphoto --json > "$tmp/server.json"
env -i HOME="$HOME" PATH="$PATH" "$node" --input-type=module - "$tmp/server.json" "$app/readyphoto" <<'JS'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
const {command,args}=JSON.parse(readFileSync(process.argv[2])).transport
assert.deepEqual([command,args],[process.argv[3],['--session-images']])
const project=process.env.HOME+'/project'
mkdirSync(project)
for(const configured of [false,true]){
  const client=new Client({name:'first-use',version:'1'})
  const env=configured?{READYPHOTO_PROJECT:project}:{}
  await client.connect(new StdioClientTransport({command,args,cwd:process.env.HOME,env}))
  try {
    const names=(await client.listTools()).tools.map(t=>t.name)
    assert.ok(names.includes('render_preview'))
    assert.equal(names.includes('open_project_photo'),configured)
    assert.equal(names.length,configured?23:12)
    console.log('Project configured:',configured,'tools:',names.length)
  } finally {await client.close()}
}
JS
cp "$CODEX_HOME/config.toml" "$tmp/before"
register <<< 1
cmp "$tmp/before" "$CODEX_HOME/config.toml"
env -i HOME="$HOME" PATH="$PATH" "$node" tests/packaged.mjs "$app/readyphoto"

# Change the dylib identity only in this disposable copy. Keep the ABI and filename.
lib="$app/sharp-libvips-darwin-arm64/lib/libvips-cpp.8.18.8.dylib"
install_name_tool -id @rpath/review.dylib "$lib"
codesign --force --sign - "$lib"
codesign --verify --strict "$lib"
otool -D "$lib" | grep -Fx '@rpath/review.dylib'
cmp "$core/Payload/readyphoto" "$app/readyphoto"
env -i HOME="$HOME" PATH="$PATH" "$node" tests/packaged.mjs "$app/readyphoto"
