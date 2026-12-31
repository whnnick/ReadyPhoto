# ReadyPhoto 1.0.0 · macOS usage and privacy

[Home](../../../README.md) · [Acceptance and distribution gates](LOCAL-ACCEPTANCE.md) · [Develop coverage](RC2.md) · [Native controls](RC3.md) · [简体中文](LOCAL.zh-CN.md)

This release targets the tested Apple Silicon and Lightroom Classic 16.0 combination. MCP reports 1.0.0. Installer receipt 0.9.32 retains the existing location, plug-in identifier and beta menu label to preserve connections. Windows remains unverified.

## Usage

1. Restart the client after upgrading. For first use follow the [maintenance guide](../v0.9/RELEASE.md) to configure the executable, plug-in and project. Use only trusted local packages. Retain both complete kits.
2. Place online uncropped test photos directly in the approved project and specify their names and requested edits. For example, “Work in the background on virtual copies of these two images. Keep snow highlights, compare native previews and export full-size JPEGs without switching modules.” Without persistent trust, follow the Library approval prompt.
3. Batch limits are 16 with persistent trust and 8 with temporary approval. Check file, index, copy, revision, settings, preview and delivery per image. Preserve order and completed export operation IDs on interruption. Follow [recovery instructions](RC3.md) and avoid blind retries.
4. Stay in Library. Native AI Denoise, auto corrections, Lens Blur and AI masks can interrupt foreground work. Require explicit module-switch consent. SDR previews cannot establish HDR display brightness.

## Launch and recovery

Trusted cold starts prefer a matching window title and document path. If the system still reports an empty window list after 18 seconds, the helper checks once for the catalog lock and the actual catalog open on that Lightroom process. Only a match and an unchanged request permit a brief activation and attempted return to the previous app. Unavailable window information, dialogs, missing Accessibility permission and slow startup may require intervention. Never edit before confirming selection. For PROJECT_PENDING inspect Library and blocking dialogs before issuing another import.

## Data, revocation and removal

- The server runs locally. Imports, virtual copies and history remain in the Lightroom catalog. Exports may retain capture metadata. Project paths, grants, receipts, presets, failure records and copy associations reside in the current user's `~/.readyphoto`. Keep that folder private.
- Clients receive paths, metadata and settings. Image mode also returns native previews. A client may forward content to its model provider. Review client policy and project access before private work.
- Sessions expire after 30 idle minutes. Use `ReadyPhoto: revoke project trust` in Library to remove persistent approval. Uninstalling retains local data, photos and client registration.
- To remove server records, revoke trust, end the session, disable the plug-in and client connection and quit related processes. Back up and inspect the data directory including exports before moving it aside. Remove the backup only after confirming it is no longer needed. Removing records loses presets, copy associations and recovery evidence. Manage catalog contents separately within Lightroom.
- See Notices.txt and Node-LICENSE.txt in the installation folder and the [distribution review](../v0.1/OPEN_SOURCE.md).

## Limits and feedback

All five Lens Blur shapes were tested on separate copies of one JPEG. Select people and landscape regions manually in Lightroom, then reread the revision and masks. Inspect unsupported preset fields first. Handle external profiles, LUTs and AI data in Lightroom. Lossless round trips of arbitrary XMP are unverified.

Include versions, tool name, status code and sanitized steps in reports. Keep photos, paths, catalogs, grants and full logs private. Use GitHub Issues for general questions. No dedicated private reporting channel is available.

## Distribution materials and usage limits

Confirm that your location and workflow comply with [Adobe developer terms](https://www.adobe.com/go/developer-terms) and applicable product licenses. Section 6.17 addresses specific authorization for mainland China, Russia and other restricted locations. Do not use or enable use in restricted locations without applicable authorization. Adobe has not endorsed the project. Do not use photos or derived data for unauthorized model training, evaluation or identification.

The kit preserves the locally tested PKG and its internal local-build notice. ThirdParty contains component notices and GPL and LGPL texts. The libvips source materials on the same release include upstream recipes, sources, patches and checksums. Transitive inputs remain under [review](LOCAL-ACCEPTANCE.md). Applicable rights to modify, replace and reverse engineer for debugging modifications are preserved. Use a disposable copy and the [replacement test](../../../tests/clean-home.sh) to check an interface-compatible library at the same path. Modified payloads will fail original package integrity checks.
