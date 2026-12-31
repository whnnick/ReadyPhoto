#!/bin/bash
# Use real package payloads, a temporary home and simulated Installer receipts.
set -euo pipefail
old=${1:?previous package directory}
new=${2:?new package directory}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/ReadyPhoto maintenance.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
export HOME="$(cd "$tmp" && pwd -P)/home"
mkdir -p "$HOME/Library/Application Support" "$HOME/.codex" "$HOME/.readyphoto" "$tmp/bin"
echo keep > "$HOME/.codex/config.toml"
echo keep > "$HOME/.readyphoto/trusted-project"
export PATH="$tmp/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cat > "$tmp/bin/pkgutil" <<'SH'
#!/bin/bash
if [[ $1 != --volume ]]; then exec /usr/sbin/pkgutil "$@"; fi
case "$3" in
  --pkg-info) cat "$HOME/receipt" ;;
  --forget) rm "$HOME/receipt" ;;
  *) exit 1 ;;
esac
SH
cat > "$tmp/bin/installer" <<'SH'
#!/bin/bash
set -eu
[[ $1 == -pkg && $3 == -target && $4 == CurrentUserHomeDirectory ]]
dst='Library/Application Support/ReadyPhotoBeta'
d=$(mktemp -d "$HOME/expand.XXXXXX")
pkgutil --expand-full "$2" "$d/pkg"
ditto "$d/pkg/Core.pkg/Payload" "$HOME/$dst"
version=$(/usr/bin/xmllint --xpath 'string(/pkg-info/@version)' "$d/pkg/Core.pkg/PackageInfo")
printf 'location: %s\nversion: %s\n' "$dst" "$version" > "$HOME/receipt"
if [[ -e "$HOME/fail" ]]; then rm "$HOME/fail"; exit 1; fi
SH
printf '#!/bin/bash\nexit 1\n' > "$tmp/bin/pgrep"
chmod +x "$tmp/bin/"*
[[ $(command -v installer) == "$tmp/bin/installer" && $(command -v pkgutil) == "$tmp/bin/pkgutil" ]]
ctl() { bash scripts/readyphotoctl "$@"; }
reject() { if "$@"; then echo 'unexpected success' >&2; exit 1; fi; }
reject ctl doctor "$old"
ctl setup "$old"
ctl setup "$old"
touch "$HOME/fail"
reject ctl update "$new" "$old"
test ! -e "$HOME/fail"
ctl doctor "$old"
ctl update "$new" "$old"
ctl doctor "$new"
reject ctl update "$old" "$new"
dst="$HOME/Library/Application Support/ReadyPhotoBeta"
touch "$dst/unknown"
reject ctl uninstall "$new"
test -f "$dst/unknown"
rm "$dst/unknown"
ctl uninstall "$new"
test ! -e "$dst"
test ! -e "$HOME/receipt"
grep -Fxq keep "$HOME/.codex/config.toml"
grep -Fxq keep "$HOME/.readyphoto/trusted-project"
echo 'Isolated maintenance checks passed'
