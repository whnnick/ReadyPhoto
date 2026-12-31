# macOS 1.0.0-rc.3 black-box acceptance

[Requirements and usage](RC3.md) · [Existing release limits](ACCEPTANCE.md) · [简体中文](RC3-ACCEPTANCE.zh-CN.md)

Unreleased local candidate. Apple Silicon, Lightroom Classic 16.0, isolated catalog and test copies. The [host runner](../../../tests/host-pro.mjs) requires the isolated project and designated catalog. Back up preferences before launch, quit normally, restore and check original trust, preferences and protected files.

## Native features and limitations

- All 76 automated checks passed, then passed again after offline dependency installation in a separate source tree. Verified packaged STDIO, simulated export, XMP booleans, merging descriptions and rejecting duplicate parameters.
- auto exposed four legacy fields that disappeared during module switching and returned with known defaults. After adjustment, whole-settings verification, preview change and export passed. denoise checked amount 35, filter record and update state on CR2. Single samples do not establish universal format support.
- fine used feather 70 and angle 12 on a portrait radial mask. Four local tone settings passed readback, preview and export. The people and landscape requests on separate test copies produced no new readable mask group within four seconds. This neither establishes a permanent SDK limitation nor qualifies as successful automatic component selection.
- roundtrip inspected and saved a regular .xmp with two RDF descriptions, generated XML, inspected it again, applied it to a copy and exported. Reinspection matched numeric values. External profiles, LUTs, AI data and arbitrary complex XMP remain unverified.
- Initial cold launch returned PROJECT_PENDING without an identifiable window. Some isolated rounds used brief test-assisted activation after catalog verification. The first case on the final build recorded one foreground switch of about 0.18 seconds. Focus interruptions remain possible. Other window states and extended operation are unverified.

All seven final-build cases auto, wb, denoise, blur, fine, local and roundtrip exported successfully. wb used JPEG. blur waited for depth and verified Circle at 35. local checked feather 75, angle 15 and four local detail controls. Other bokeh shapes have no individual host tests.

## Batch and recovery

The intermediate RC3 build passed full16 and recover16. Five JPEGs, three HEICs and eight RAWs (NEF, DNG, ARW, CR3, CR2, RW2, ORF, RAF). Derived one working copy per master, rendered a baseline, adjusted exposure, highlights, shadows, texture and vibrance, then checked parameters, revision, preview digest change and SDR JPEG export. Controlled settings exercised the pipeline. Individual aesthetic quality was not rated.

Terminated only the isolated MCP child after verifying image eight. A new process rejected the reversed list and continued from image nine in the original order. Sixteen distinct operation IDs produced sixteen files totaling 107895682 bytes. Verified digests, dimensions and decoding. The complete receipt list returned BATCH_COMPLETE. No power loss during a write or Lightroom crash was simulated. Later changes to Auto Tone verification, local tones and ownership after unavailable operations were tested separately from the full batch.

## Installation and release conditions

Simulated RC2 to RC3 maintenance in a temporary home with real payloads. The first injected upgrade failure left Native.lua behind and prevented verification of the previous version. The fix quarantines only known additions identical to the failed package. Rerun passed rollback, upgrade, downgrade rejection, unknown file protection, uninstall and configuration retention.

Upgraded the current account to installer receipt 0.9.31. Installed files matched the final build and repeat setup skipped installation. A new Codex process registered 23 tools and returned HOST_NOT_RUNNING with Lightroom closed. Verified both preference files, original trust, Codex configuration, 491 protected files, isolated inputs and existing outputs. The ski copy matched its source.

Clean Mac installation, distribution signing and notarization, Adobe terms, third-party licenses, privacy and public history cleanup remain open. Windows deferred. No push, tag or release.
