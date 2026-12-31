[Home](../../../README.md) · [简体中文](PRODUCT.zh-CN.md) · [Architecture](ARCHITECTURE.md) · [Plan](PLAN.md) · [Acceptance](ACCEPTANCE.md)

[Editing guide](../v0.5/PRODUCT.md) · [Black-box acceptance](../v0.5/ACCEPTANCE.md)

# ReadyPhoto requirements · v0.1

Ship macOS first. Retain shared code and defer Windows-specific development and installed-host testing until after the first macOS release. The v0.1 targets below are tracked in [acceptance](ACCEPTANCE.md) with evidence and release conditions.

## User problem

A photographer working in Codex needs to specify which photo, which version and which adjustments should change. They want to continue editing in Adobe Photoshop Lightroom Classic. Repeatedly loading temporary plug-ins, editing the wrong copy or noticing lost colors only after export makes that work expensive.

Photographers need a reliable starting point and a way back. AI client users need reusable operations that leave the keyboard and pointer available. Future batch users need a shared look with separate exposure, white balance, subject and HDR decisions on each frame.

## First workflow

1. Specify a project file under RP-10 or select one cataloged SDR JPEG with an online original. Start from the original or an existing virtual copy. Show catalog, file, version, dimensions and current settings. Return candidates and stop writes if ambiguous.
2. Create a working copy with a traceable source. For “add 0.3 EV” on a +0.2 EV source, verify the copy and set its exposure to +0.5 EV.
3. Read back actual changes and show Lightroom renders at the same framing and display size. Continue refining the working copy or return to the unchanged source. A retry must never compound an adjustment.
4. Export only when requested. Deliver one chosen result by default and report its path, lineage, checks and exceptions.

## Required outcomes

| ID | User action | Observable result |
|---|---|---|
| RP-01 | Check connection | Distinguish closed host, disconnected plug-in, incompatible version and ready state. A probe never launches Lightroom |
| RP-02 | Identify the selection | Distinguish same-name files and virtual copies. Switching catalogs or sources prevents stale writes |
| RP-03 | Make a reversible version | Inherit effective settings, retain source identity, original bytes, source settings and existing masks |
| RP-04 | Adjust basic tone | Support exposure, contrast, highlights, shadows, whites and blacks, alone or together. Return observed differences and reject unknown or invalid values |
| RP-05 | Compare actual renders | Associate before/after renders with versions and timestamps. Never present stale pixels as current |
| RP-06 | Deliver the photo | High-quality sRGB JPEG at the current framing without additional resizing. Verify decoding, dimensions, orientation, capture time and known offset. Prevent overwrites |
| RP-07 | Recover from interruption | Distinguish unexecuted, complete and uncertain operations. Reconcile before retrying a copy or export. Detect concurrent manual edits |
| RP-08 | Restrict data access | Limit access to selected inputs and authorized output roots. Allow disabling image returns. Omit images and full paths from logs |
| RP-09 | Work on either platform | Same tools, semantics and errors on macOS and native Windows. Test foreground, background, minimized and modal states separately |
| RP-10 | Start with one project file | Launch on explicit request only. Resolve the approved absolute path to a master or import after confirmation. Select automatically. Export only on request to the project folder with the original stem and `_Final.jpg`, without overwriting |
| RP-11 | Sequential editing | Approve an explicit list once. Scope, render and deliver each photo separately. Reject stale advances and cross-photo writes |
| RP-12 | Local gradients | Add radial, linear and combined gradients only to working copies. Adjust new group exposure and preserve existing groups |
| RP-13 | Persistent project trust | Resume on request for one explicitly authorized folder and catalog. Reject replacements and escapes. Allow revocation |

Each requirement maps to [black-box cases](ACCEPTANCE.md). Use isolated catalogs and report failed checks explicitly.

## Defaults and boundaries

- Never create copies with an empty or multiple selection. Only newly registered or explicitly reauthorized and verified working copies can be edited. All other copies remain read-only sources. Check original bytes with automatic XMP writing both enabled and disabled.

- Users supply a running Lightroom Classic installation and enable the plug-in. Launch the host only for an explicit task with prior opt-in. Surface any need for interaction.
- Start with one SDR JPEG, allowing confirmed in-place import by path. Flag HDR, uncertain dynamic range, offline originals and unsupported process or crop states. Never silently convert HDR to SDR.
- Append `_Final.jpg` once to the original stem, for example `IMG_0001_Final.jpg`. The destination is configurable. A typical Chinese workflow uses `调色成片/最终版`. Use a separate batch directory on collision and return the actual path.
- Exclude deletion, overwriting originals, direct catalog database writes, arbitrary code execution, modifying source versions, an independent editor, accounts, hosted models, telemetry and automatic library scans.
- The client may transmit previews to its model provider. Metadata-only mode sends no pictures and cannot establish visual acceptance.

## Later targets

| Version | Scope | Acceptance example |
|---|---|---|
| v0.2 | Version selection, masks, curves, color mixer, presets | Change one named mask while preserving others. Gate AI selection by measured capability |
| v0.3 | Linked crops, color sampling, clipping | Compare source, reference and edited version. Detect loss of gray fabric or distant blue clothing |
| v0.4 | Bulk import, groups, batches, collections | Try representative shots, override per image, cancel and resume with a failure list |
| v0.5 | HDR and SDR | Detect per file, verify gain maps, HDR decoding and SDR fallback. Record screen checks separately |
| v0.6–v1.0 | Installation and release | Share install logic across commands and packages. Preserve settings on update and user assets on uninstall |

Personal styles, approved examples and private preferences belong in external skills or archives. Example settings must never become universal grading rules.
