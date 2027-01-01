[简体中文](CHANGELOG.zh-CN.md) · [Home](README.md)

## 1.3.0 · macOS · 2027-01-01

- [Adaptive editing](docs/versions/v1.3/PRODUCT.md) is the default for new project image jobs. Use `professional:false` for quick mode.
- Combine multiple AI masks and gradients and revise owned masks by index. Review successive corrections before approving export. Readback covers 64 groups including inherited masks. Receipt 0.9.35.

## 1.2.0 · macOS · 2027-01-01

- [Professional mode](docs/versions/v1.2/PRODUCT.md) adds project styles, individual Develop settings, optional AI masks and gradients. Quick mode remains available.
- New refine_photo tool for per-photo visual review and one correction round. Export requires acceptance. Project image mode exposes 25 tools. Receipt 0.9.34.

## 1.1.0 · macOS · 2026-12-31

- Add [project_queue](docs/versions/v1.1/PRODUCT.md) for automatic batches from a list or folder. Adapt tones on virtual copies using native previews and verify SDR JPEG deliveries.
- Persist progress with pause, cancellation, resume, pagination and safe retries. Ambiguous writes require review. Retain existing trust. Installer receipt 0.9.33.

## 1.0.0 · macOS · 2026-12-31

- First public source and Apple Silicon installation kit with checksums, dependency materials and known limits.

- Pin libvips review inputs, collect notices and test first registration and library replacement in a temporary home. Check five bokeh shapes and AI selection limits. Server, plug-in and receipt unchanged.

- When a trusted cold launch reports an empty window list, check the catalog open in the process, its lock and the pending request. Leave existing processes alone.
- Include the project license and collected dependency notices in the user package. Verify the added notice file during failed-upgrade rollback. Receipt 0.9.32. [Local use](docs/versions/v1.0/LOCAL.md) · [Acceptance and limits](docs/versions/v1.0/LOCAL-ACCEPTANCE.md)

## 1.0.0-rc.3 · macOS · Unreleased

- Added native Auto Tone, Auto White Balance, AI Denoise and Lens Blur on trusted working copies with explicit module-switch consent. Added radial feather, rotation and local tone controls.
- Read a named project .xmp and return supported preset fields as RDF/XML. Added 16-image edit, export and recovery checks. Installer receipt 0.9.31. [Coverage](docs/versions/v1.0/RC3.md) · [Checks](docs/versions/v1.0/RC3-ACCEPTANCE.md)

## 1.0.0-rc.2 · macOS · Unreleased

- Added a trusted working-copy Develop tool, paired white balance, perspective, crop dimension checks, Glow and local detail. Capture selected fields at a revision and apply them across photos. Custom XMP white balance requires a complete numeric pair.
- Raised the persistent-trust limit to 16 photos and aligned trusted deadlines to avoid delayed acceptance. Installer receipt 0.9.30. [Coverage](docs/versions/v1.0/RC2.md) · [Checks](docs/versions/v1.0/RC2-ACCEPTANCE.md)

## 1.0.0-rc.1 · macOS · Unreleased

- Combines v0.9.4 portrait and mask patch comparisons, monochrome and defringe fields with v0.9.5 background switching, expired request recovery and cancellation before dispatch. Installer receipts continue the existing sequence at 0.9.29.

## 0.9.3-beta.1 · macOS · Unreleased

- Added read-only XMP preflight, parametric splits, vignette fields and camera restriction reporting. Preview comparisons flag local highlight and shadow risks. Added five camera RAW and phone HDR checks.

## 0.9.2-beta.1 · macOS · Unreleased

- Trusted macOS projects accept decodable RAW and HEIC with experimental HDR development for gain-map HEIC and RAW. Extended XMP global settings and point curves report unsupported fields. Native previews include tonal distribution, local detail warnings and comparisons.

## 0.9.1-beta.1 · macOS · Unreleased

- Adjust mask exposure by name, save or import personal tone presets, compare native previews across photos, group by subject and light, and review failures after restart.

## 0.9.0-beta.1 · macOS · Unreleased

- Added macOS per-user setup, diagnostics, verified updates with rollback and guarded removal. The CLI uses the same PKG as the graphical installer.

## 0.5.0-beta.1 · macOS · Unreleased

- Derive from a specific copy, adjust curves, HSL, built-in looks and mask exposure, create AI selections, sample three previews, filter a folder, resume batches, organize collections and export HDR and SDR JPEGs.
- Verified cold-start recovery, collision handling, local upgrade and Codex registration on macOS.

## 0.1.0-rc.3 · Unreleased

- Added persistent macOS trust for one folder and catalog pair. Initialize at startup, create temporary sessions on request and allow revocation.

## 0.1.0-rc.2 · Unreleased

- The macOS package now minimizes the matching Lightroom main window on new approval by default. Cancellation, renewal and batch advance do not trigger it.

## 0.1.0-rc.1 · Unreleased

- Derive installer versions from the plug-in build number for candidate upgrades. Added an eight-photo host test with server termination, reconnection and receipt replay after export four.

## 0.1.0-beta.6 · Unreleased

- Approve 2–8 project JPEGs once and process them in order with individual delivery. Stale scopes cannot advance twice.
- Add custom radial, linear and combined gradients with exposure updates by ID. Preserve inherited masks. Verified a minimized three-photo batch in isolation.

## 0.1.0-beta.5 · Unreleased

- Add optional `open_project_photo`. Launch on demand, confirm in Library, reuse or add the requested JPEG, select its master and deliver requested exports to the project. Keep manual mode. Background and minimized editing, previews and exports passed on the isolated fixture. Verified user-domain PKG upgrade and a fresh Codex session.

## Roadmap change · Unreleased

- Move on-demand launch, single-file lookup and import, automatic selection and project delivery into the first macOS release. Add RP-10 and BB-12. Bulk import stays in v0.4.

## Source preparation · Unreleased

- Adopt MIT for eligible original code. Add a dependency inventory and [Open-source review](docs/versions/v0.1/OPEN_SOURCE.md) covering Adobe terms, trademarks, history privacy and package restrictions. Runtime version unchanged.

## 0.1.0-beta.4 · Unreleased

- Replaced the camera lens and highlights with a framed landscape and a green checkmark.

## 0.1.0-beta.3 · Unreleased

- Session mode now uses a 30-minute idle timeout and supports verified resumption after reauthorization. Derive once from older copies.
- Added a Ready series camera icon to MCP metadata.

## 0.1.0-beta.2 · Unreleased

- Removal accepts recognized top-level Finder metadata. An extra test file still blocked removal. Uninstall and reinstall passed.
- Fixed exports of progressive and grayscale JPEGs without EXIF, rejected truncated files early and omitted output roots from receipts.
- Added optional Codex setup. Tested mask preservation, image and log boundaries, HDR rejection and reauthorization after abrupt host exit.

## 0.1.0-beta.1 · Unreleased

- Added a user-domain installer, guarded removal and expired request recovery. Check output permissions early and conservatively reject MPF or gain-map hints.
- Tested minimized operation, catalog changes, native edit conflicts, competing writes and interruption after publication. See [acceptance](docs/versions/v0.1/ACCEPTANCE.md).

## 0.1.0-alpha.1 · Unreleased

- Added time-limited selection grants, working copy identity, six-control differences and operation queries on macOS.
- Added optional native previews, collision-safe delivery, revocation and normal shutdown cleanup. Retained M0 entry points.
- Tested Codex, the standalone runtime and Lightroom together in isolation. See [acceptance](docs/versions/v0.1/ACCEPTANCE.md).

## 0.1.0-m0.11 · Unreleased

- M0.11 produced local macOS arm64 PKG and Windows x64 MSI prototypes. The extracted Mac executable ran without system Node.js. Keep its image libraries alongside it. Windows was cross-built and inspected only. Neither package was installed or released.
- Added payload comparisons, standalone stdio checks and simulated JPEG export. Build tools are development dependencies only. Update the plug-in and server together.

## 0.1.0-m0.10 · Unreleased

- M0.10 verified HDR Develop, previews, full-size export and explicit SDR fallback for a gain-map JPEG in a separate test plug-in. Standard MCP experiments remain SDR-only and reject detected gain-map sources with `UNSUPPORTED_HDR`.
- The old background control included snow between the legs. Separate controls passed on this sample. Inspect edges per image.
- Update the server and plug-in together.

## 0.1.0-m0.9 · Unreleased

- Added opt-in `apply_lab_ai_mask` for Lightroom subject, sky and background selection and targeted local exposure on isolated derivatives.
- Wait for segmentation and check controller identity, Develop settings and AI update status. Block writes to old copies.
- Update server and plug-in together. The [host record](docs/versions/v0.1/FEASIBILITY.md) documents the failed background control check and SDK limits.

## 0.1.0-m0.8 · Unreleased

- Added opt-in `apply_lab_mask` to create three fixed mask types and change local exposure by ID on new lab copies.
- Wait for Lightroom to assign mask IDs. Compare the full Develop table and stop further writes on unexpected changes.
- Recorded [regional preview comparisons, catalog reopening and source protection](docs/versions/v0.1/FEASIBILITY.md). Upgrade the plug-in and server together.

## 0.1.0-m0.7 · Unreleased

- Added separate consent for single-photo native JPEG export. Verify dimensions, orientation, decode, sRGB identification and nine capture fields before delivery.
- Preserve existing files in place and use a new batch on collision. Retry by operation ID without dispatching uncertain operations again.
- Recorded [macOS export and lost reply tests](docs/versions/v0.1/FEASIBILITY.md). Update server and plug-in together.

## 0.1.0-m0.6 · Unreleased

- Added opt-in `render_preview` with separate preview and write permissions. Upgrade server and plug-in together.
- Verify a signed digest of the Lightroom render, decode with sharp, normalize orientation and remove photo metadata. Wrong targets and stale revisions return no image.
- Recorded [two macOS host runs](docs/versions/v0.1/FEASIBILITY.md) covering successive exposure changes, restoration and image readback.

## 0.1.0-m0.5 · Unreleased

- Added opt-in lab tools `create_virtual_copy` and `apply_develop_settings`. Check selection, revision, inheritance and readback while protecting masters and existing copies.
- Bound the handshake to the plug-in version. Record intent before dispatch and reuse receipts on same-ID retries. Develop controls can lead catalog readback, so edit sessions end when they detect a departure from Library.
- Added [host reproduction steps and limits](docs/versions/v0.1/FEASIBILITY.md) covering concurrent clients, lost replies, automatic XMP settings and reopening. Update server and plug-in together.

## 0.1.0-m0.4 · Unreleased

- Added the read-only, parameterless `get_selection` for lab fixtures. It distinguishes masters, virtual copies and multiple selection and reads six Develop values. Update server and plug-in together.
- Fixed parsing of the empty selection response. Added [host evidence](docs/versions/v0.1/FEASIBILITY.md) and simulated regression tests.

## 0.1.0-m0.3.2 · Unreleased

- Connect both channels after signed discovery and send commands only after verifying the greeting. The plug-in checks for closed connections and withdrawn requests.
- Tested read-only status with an empty Lightroom Classic 16.0 catalog on macOS and added a manual host check. See [coverage and limitations](docs/versions/v0.1/FEASIBILITY.md).

## 0.1.0-m0.3.1 · Unreleased

- Fixed the Lua plug-in rejecting fragmented authentication requests as duplicates. Retained one reply per session and the frame size bound. Update server and plug-in together.
- Matched the official Lightroom Classic 16.0 SDK to the installed build and recorded [API and licensing checks](docs/versions/v0.1/FEASIBILITY.md). Host tests remain pending.

## 0.1.0-m0.3 · Unreleased

- Added an isolated lab, read-only MCP status tool and manually started Lightroom prototype.
- Added two-channel authentication, expiry, replay rejection and recovery tests. Fixed a race exposing incomplete requests.
- [Lab notes](docs/versions/v0.1/FEASIBILITY.md) separate automation, host and platform evidence. No photo access.
