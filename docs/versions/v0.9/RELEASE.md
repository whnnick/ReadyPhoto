# ReadyPhoto 0.9.0-beta.1 · macOS local release notes

[1.0 local use and privacy](../v1.0/LOCAL.md) · [1.0 acceptance and release gates](../v1.0/LOCAL-ACCEPTANCE.md)

[RC3 native Develop and preset exchange](../v1.0/RC3.md) · [RC3 black-box checks](../v1.0/RC3-ACCEPTANCE.md)

[RC2 Develop coverage and usage](../v1.0/RC2.md) · [RC2 black-box checks](../v1.0/RC2-ACCEPTANCE.md)

[macOS 1.0 release candidate](../v1.0/PRODUCT.md) · [Black-box checks and release blockers](../v1.0/ACCEPTANCE.md)

[Camera checks and XMP preflight](../v0.9.3/PRODUCT.md) · [Current acceptance and release gaps](../v0.9.3/ACCEPTANCE.md)

[Formats, XMP and quality](../v0.9.2/PRODUCT.md) · [Current acceptance](../v0.9.2/ACCEPTANCE.md)

[Editing workflow](../v0.9.1/PRODUCT.md) · [Current acceptance](../v0.9.1/ACCEPTANCE.md)

[Home](../../../README.md) · [Original plan](../v0.1/PLAN.md) · [Editing scope](../v0.5/PRODUCT.md) · [Acceptance and gaps](ACCEPTANCE.md) · [简体中文](RELEASE.zh-CN.md)

## Scope

The local kit targets Apple Silicon and Lightroom Classic 16.0 with the earlier JPEG editing scope. The service bundles its runtime and image libraries. Install the client separately. The PKG is unsigned and unnotarized. Use only trusted local builds. Included checksums detect changes but cannot authenticate the source. Retain the entire kit.

## Per-user maintenance

Run from the kit directory without sudo. Quit Lightroom and all ReadyPhoto servers before changing the installation. The destination is `~/Library/Application Support/ReadyPhotoBeta`. Commands use the same user PKG and macOS Installer as manual installation. The graphical installer omits the wrapper's previous-package check and rollback.

| Task | Command and behavior |
|---|---|
| Install | `bash readyphotoctl setup .` leaves a matching installation untouched. Follow the README to register Codex separately and load the plug-in |
| Check | `bash readyphotoctl doctor .` checks package digest, executable signature, receipt and content. It reports host location, Codex command and presence of a trust file. Verify actual connectivity with get_status in the client |
| Upgrade | Set OLD_KIT to the installed kit directory. From the new kit run `bash readyphotoctl update . "${OLD_KIT:?}"`. Both kits and the current installation must verify. Installation or verification failure triggers an attempt to reinstall and verify the old kit. Start a fresh client session afterward |
| Remove | To revoke trust, use the Library plug-in menu first. Unregister the plug-in and quit, then run `bash readyphotoctl uninstall .`. Unexpected installed content stops removal. Client entries, trust, exports and personal data remain. Remove your Codex registration separately if needed |

If rollback cannot be verified, retain both kits and unexpected files. Inspect the receipt and destination before restoring the previous user PKG with Installer. Check against the previous kit afterward. Do not clear catalogs or settings. Removing the service does not undo imports.

Developers can run `npm test` and `node scripts/package-lab.mjs --mac-only`. Set BUILD to the printed directory. Run `bash tests/verify-packages.sh "$BUILD" --mac-only` before `bash scripts/bundle-user.sh "$BUILD" "$OUT"`. The latter requires a new output directory.
