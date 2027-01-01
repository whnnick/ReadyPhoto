**English** · [简体中文](README.zh-CN.md)

<p align="center"><img src="docs/versions/v0.1/ReadyPhoto.svg" width="96" alt="ReadyPhoto"></p>
<h1 align="center">ReadyPhoto</h1>
<p align="center">Reversible photo editing in Adobe Photoshop Lightroom Classic through a local MCP server.</p>

[1.3 adaptive editing](docs/versions/v1.3/PRODUCT.md) · [Host acceptance](docs/versions/v1.3/ACCEPTANCE.md)

[1.2 professional workflow](docs/versions/v1.2/PRODUCT.md) · [Host acceptance](docs/versions/v1.2/ACCEPTANCE.md)

**Adaptive editing by default in image mode** · Enable image mode for a trusted project. Ask Codex to “Use the professional queue with my style. Allow temporary Develop switching for AI masks. Inspect each native render, use multiple masks and correction rounds as needed and export only after review.” Keep the same client session running. Previews, style names, guidance and settings may reach the client’s model. No private style files are bundled.

[1.1 automatic queue](docs/versions/v1.1/PRODUCT.md) · [1.1 acceptance](docs/versions/v1.1/ACCEPTANCE.md)

**Quick background queue** · After granting persistent trust, ask Codex to “Use project_queue with `professional:false` on every original in this folder. Edit tones on virtual copies, export SDR JPEGs and report progress and failures.” There is no fixed job size cap. Internal batches contain up to 16 photos. Keep the MCP server running. Resume by job ID after a restart or retry safe failures separately. Cold launch may briefly activate once.

[1.0 local use and privacy](docs/versions/v1.0/LOCAL.md) · [1.0 acceptance and release gates](docs/versions/v1.0/LOCAL-ACCEPTANCE.md)

[Download for macOS](https://github.com/whnnick/ReadyPhoto/releases/tag/v1.3.0) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

## Quick start

**v1.3.0 · Tested on Apple Silicon with Lightroom Classic 16.0**. Use Codex or another STDIO MCP client to create virtual copies, adjust Develop settings, compare native previews and export JPEGs. ReadyPhoto runs locally without a separate AI API key. Windows is unverified.

> Independent community project. The installer has no Apple Developer ID signature or notarization. macOS may block installation. Adobe regional authorization, distribution and AI terms remain unconfirmed. Read the [usage limits](docs/versions/v1.0/LOCAL.md) and confirm applicable permissions before use.

1. Download `ReadyPhoto-1.3.0-macOS-arm64.zip` and `SHA256SUMS` from the release. Run the check below in the download folder. Extract only after it reports OK.
2. Quit Lightroom Classic. For a first install, open `ReadyPhoto-User.pkg`. Keep the whole kit for maintenance. For upgrades see the instructions below.
3. If you have the Codex CLI, run `connect-codex.command`. Start with option 1 for read-only access. Option 3 allows the client and its model to receive previews. Restart Codex.
4. In Lightroom, choose File → Plug-in Manager → Add and select `~/Library/Application Support/ReadyPhotoBeta/ReadyPhoto.lrplugin`. Select one copied JPEG in an isolated test catalog. Choose Library → Plug-in Extras → `ReadyPhoto: read selected JPEG (30 min idle)`.
5. Ask Codex “Use ReadyPhoto to read the current selection and exposure without changing the photo.” Confirm the connection before enabling editing or project mode below.

```sh
grep '  ReadyPhoto-1.3.0-macOS-arm64.zip$' SHA256SUMS | shasum -a 256 -c -
```

### Verify from source

Use Node.js 24 or newer in the source root. The desktop kit includes its own runtime.

```sh
npm ci --ignore-scripts
npm test
```

## Professional editing on macOS

All five Lens Blur shapes were tested. Select people and landscape regions manually. Source review and PKG distribution have separate [acceptance criteria](docs/versions/v1.0/LOCAL-ACCEPTANCE.md).

Trusted working copies now support native Auto Tone, Auto White Balance, AI Denoise on eligible RAW, and Lens Blur. `apply_native_develop` requires explicit consent to temporarily enter Develop and may interrupt foreground work. Skip it for background-only workflows. XMP exchange covers supported fields only.

Trusted projects can use `apply_develop_panel` for white balance, detail, grading and framing. Use `capture` in `personal_presets` to save selected settings for other working copies.

[Editing guide](docs/versions/v0.5/PRODUCT.md) · [Editing acceptance](docs/versions/v0.5/ACCEPTANCE.md)

Derive from a specific copy, adjust curves, HSL, built-in looks and mask exposure, create AI selections, sample three previews, filter a folder, resume batches, organize collections and export HDR and SDR JPEGs.

1. Pair the 1.3.0 server and plug-in. Set the MCP server environment variable `READYPHOTO_PROJECT` only in edit or image mode. Use an approved absolute directory without a trailing slash, writable and on the session volume. Restart the client. Manual selection remains the default. The existing connection script does not set the project.
2. Name an online JPEG directly in that folder. Trusted macOS projects also accept selected RAW and HEIC formats. Call `open_project_photo` with only its absolute `path`. Both single and batch requests can launch Lightroom Classic in the standard location. Finish current work and end any manual grant first. `CONFIRM_IN_LIGHTROOM` means approval is still pending.
3. Only for `CONFIRM_IN_LIGHTROOM`, within five minutes use Library → Plug-in Extras → ReadyPhoto: confirm project JPEG. Check the catalog and file. Approval adds the photo in place if missing, switches to All Photographs and selects the master automatically. Ending a session does not undo an import. Start with an isolated catalog and a test copy.
4. Check `projectPhoto: true`, filename, master and revision via `get_selected_photos` before creating a copy. Export only on request. Project grants deliver beside the source regardless of `READYPHOTO_OUTPUT`. Collisions use a separate batch subfolder. Inspect the catalog before retrying after filter issues, authorization failure or uncertain imports.
### Optional persistent authorization

Explicitly approve one local folder and one existing catalog. Set the variables below to their absolute paths and run from the installed program directory. Trust alone does not scan the folder. Clients under this account with access to the service and project can request current and future direct children. Previews and metadata may reach the model. Enable only for trusted clients.

```sh
./readyphoto --trust-project "${READYPHOTO_PROJECT:?}" "${CATALOG:?}"
```

Use Library for single and batch requests. After `PROJECT_READY`, check the selection and `trustedProject`. For `PROJECT_PENDING`, check startup or blocking dialogs before resubmitting. Folder or catalog changes block access. Thirty minutes idle ends the temporary session. A new request establishes another session without replaying unfinished writes. Revoke via Library → Plug-in Extras → ReadyPhoto: revoke project trust. Files and exports remain.


**Manual batches.** Explicitly name 2–8 photos in Codex, or up to 16 with persistent trust. The client submits ordered absolute `paths` via `open_project_batch`. Without persistent trust, approve once in the same Library menu. Check each filename and `batch.index`, derive a copy, edit, preview and export as requested. Call `next_project_photo` with the current selection’s `catalog` as `expected_scope`. Advancing invalidates the previous grant. There is no backward step. The last item returns `BATCH_COMPLETE`. End the session from the menu. After 30 minutes idle, request remaining files again. Only untrusted projects need another confirmation.
**Recovery.** If the server disconnects between photos, reconnect and verify the filename, batch index, copy and revision. Within the same grant, check the export receipt using the original operation ID and identical arguments before advancing. If authorization expired or state is uncertain, inspect existing files before retrying. Avoid restarting the whole batch blindly.


**Gradient masks.** Use `apply_gradient` to add radial, linear or combined gradients on a working copy and adjust local exposure by ID. ID edits are limited to groups created on this copy in this grant. See the editing guide for exposure on inherited groups. Read `gradients` via `get_selected_photos` and check geometry and effect in a native preview. Batch AI selection and arbitrary existing mask edits remain unsupported.

**Background use.** Stay in Library. The connected macOS package attempts to minimize the current catalog window once on approval. Renewals, batch advances and reconnections leave it alone. This requires Accessibility access. Missing permission, a window mismatch or a blocking dialog may leave the window visible. Only on a trusted cold launch, ReadyPhoto may briefly activate the matching catalog once to initialize the plug-in and attempt to return focus. If the window list is still empty after 18 seconds, a single activation requires the same pending request, a catalog lock and the trusted catalog open in that Lightroom process. System or host dialogs can interrupt this. An existing Lightroom process is never deliberately activated. Use MCP for reads, copies, adjustments, previews and exports. Avoid repeated activation or synthetic input. Return manually for catalog selection, consent or blocking dialogs. Quit Lightroom before upgrading and start a fresh Codex session afterward. Existing connections may be stale.

## Status

**macOS validation scope**. Verified batch recovery after Lightroom restart, output collision protection and registration of 25 tools in a fresh Codex session in project image mode. Use online, uncropped originals. Trusted working copies can be cropped. RAW, HEIC and HDR require the trusted macOS package workflow. AI masks require explicit permission to switch modules and may briefly reveal the window.

[Open-source review](docs/versions/v0.1/OPEN_SOURCE.md) · [Distribution materials and usage limits](docs/versions/v1.0/LOCAL.md)

Ship macOS first. Retain shared code and defer Windows-specific development and installed-host testing until after the first macOS release.

[Verification](docs/versions/v0.1/FEASIBILITY.md) · [Changelog](CHANGELOG.md)

## Longer edits and resuming

Successful selection and Develop reads, copy creation, adjustments and native rendering reset the timer. Status polling, receipt queries, rejected calls and chat do not. Leaving Library, switching catalogs or ending a session revokes access.

Select the previous working copy alone and choose `ReadyPhoto: allow JPEG copies, edits, previews and export (30 min idle)` again. Refresh the selection. Use the new revision only when `workingCopy: true`. Older requests cannot authorize new writes. Beta 2 and earlier lack resume records, so derive once from the older version. Restart the client and Lightroom after upgrading. Registration persists.

## Connect Codex

After installation, double-click [connect-codex.command](scripts/connect-codex.command) to register via the local Codex CLI. Choose 1 for reads, 2 for copy edits and exports, or 3 to also allow preview pixels to reach the client and its model. Enter cancels. Existing entries are preserved. Restart Codex and load the plug-in in step 3 below. Remove this registration with `codex mcp remove readyphoto`. Other MCP clients can use the STDIO flags below.

## macOS maintenance

Use only trusted local Apple Silicon kits. The package is unsigned and unnotarized. Quit Lightroom and ReadyPhoto first. Run from the kit folder. Register the client and load the plug-in separately after first installation.

```sh
bash readyphotoctl setup .
bash readyphotoctl doctor .
```

Keep the old kit directory and run `bash readyphotoctl update . "${OLD_KIT:?}"` from the new one. Before `bash readyphotoctl uninstall .`, unregister the plug-in and quit the host and server. Client settings, project trust and photos remain.

## Local trial

1. Start with an isolated catalog and copied photo. Keep the executable, native libraries and `ReadyPhoto.lrplugin` together. Source builds require Node.js 24 or later, `npm ci --ignore-scripts` and `npm run build`.
2. Configure a local stdio MCP server using the `readyphoto` executable and one flag below. For source builds run `node dist/main.js --session`. Use absolute executable or entry script paths in the client. Start the server first. No arguments still selects the isolated M0 experiment.
3. Load the plug-in via File → Plug-in Manager. Select one JPEG in Library. Under Library → Plug-in Extras choose `ReadyPhoto: read selected JPEG (30 min idle)` or `ReadyPhoto: allow JPEG copies, edits, previews and export`. Grants end after 30 minutes of inactivity. Choose `ReadyPhoto: end session` to revoke early.
4. Call `get_status` then inspect the selection. Edit verified working copies only. Exports default to `~/.readyphoto/exports`. To change the destination, set `READYPHOTO_OUTPUT` at startup to an existing absolute directory on the same volume without symlinks. Exports retain capture metadata.
5. After disconnection query `get_operation` with the same ID. For `UNKNOWN` or verification failure, inspect the catalog and output folder before considering a new operation.

| Startup flag | Scope |
|---|---|
| `--session` | Read status, selection and Develop values |
| `--session-edit` | Also create copies, adjust tones, export and look up operations without returning images |
| `--session-images` | Also return native previews which clients may forward to a model |

Example request “Create a working copy of this version. Raise exposure by 0.3 EV and leave everything else unchanged. Show both previews and wait for confirmation before exporting.”

## License and trademarks

[MIT](LICENSE) covers only original ReadyPhoto code that contributors have the right to license. Third-party components, Adobe tools and brand assets are excluded.

ReadyPhoto is independent of Adobe and OpenAI and has no endorsement from either. Adobe, Photoshop and Lightroom are either registered trademarks or trademarks of Adobe in the United States and/or other countries.

## Version history

<p align="center"><a href="docs/versions/v0.1/PRODUCT.md">Requirements</a> · <a href="docs/versions/v0.1/ARCHITECTURE.md">Architecture</a> · <a href="docs/versions/v0.1/PLAN.md">Roadmap</a> · <a href="docs/versions/v0.1/ACCEPTANCE.md">Acceptance</a></p>

[Maintenance](docs/versions/v0.9/RELEASE.md) · [Maintenance checks](docs/versions/v0.9/ACCEPTANCE.md)

[Editing workflow](docs/versions/v0.9.1/PRODUCT.md) · [Previous acceptance](docs/versions/v0.9.1/ACCEPTANCE.md)

Adjust mask exposure by name, save or import personal tone presets, compare native previews across photos, group by subject and light, and review failures after restart.

[Formats, XMP and quality](docs/versions/v0.9.2/PRODUCT.md) · [0.9.2 acceptance](docs/versions/v0.9.2/ACCEPTANCE.md)

Trusted macOS projects accept decodable RAW and HEIC with experimental HDR development for gain-map HEIC and RAW. Extended XMP global settings and point curves report unsupported fields. Native previews include tonal distribution, local detail warnings and comparisons.

[Camera checks and XMP preflight](docs/versions/v0.9.3/PRODUCT.md) · [0.9.3 acceptance](docs/versions/v0.9.3/ACCEPTANCE.md)

[macOS 1.0 release candidate](docs/versions/v1.0/PRODUCT.md) · [Black-box checks and release blockers](docs/versions/v1.0/ACCEPTANCE.md)

[RC2 Develop coverage and usage](docs/versions/v1.0/RC2.md) · [RC2 black-box checks](docs/versions/v1.0/RC2-ACCEPTANCE.md)

[RC3 native Develop and preset exchange](docs/versions/v1.0/RC3.md) · [RC3 black-box checks](docs/versions/v1.0/RC3-ACCEPTANCE.md)
