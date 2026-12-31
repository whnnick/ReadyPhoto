# 0.9.2-beta.1 · macOS black-box checks

[Requirements](PRODUCT.md) · [Maintenance](../v0.9/RELEASE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

2026-12-29, Apple Silicon, Lightroom Classic 16.0, isolated catalog and separate project trust. The [host tests](../../../tests/host-pro.mjs) used the packaged STDIO server. Camera samples from [raw.pixls.us](https://raw.pixls.us/) were checksum verified. Fixtures and personal configuration stay outside Git.

## Originals and HDR

For each source, formats opened the master, checked identity, created a virtual copy, rendered, changed exposure, read it back and compared preview digests. Output checks covered JPEG dimensions, gain map presence and file digest. The first four rows used the initial build. The last used the revised build.

|Sample|Native size|Delivery|
|---|---|---|
|SDR HEIC converted from a JPEG copy|4110×5480|SDR passed|
|Synthetic gain-map HEIC|1200×800|HDR and SDR passed|
|Leica M8 DNG|3916×2634|SDR passed|
|Sony ILCE-6000 ARW|6000×4000|SDR passed|
|Nikon D70 NEF|3008×2000|HDR and SDR passed on retest|

The first NEF copy request stopped on a revision change. The revised build checked initial RAW stability before a fresh operation. After a one-stop reduction on the synthetic HEIC, independent decoding measured the same highlight at 3.82 then 1.91 in extended linear red and 0.67 in the SDR output.

## XMP and diagnostics

The revised build passed look. The synthetic preset used exposure +0.30, shadows +11, texture +25, clarity +4, dehaze +3, vibrance +10, blue hue −7 and a master curve through (0,0) (128,136) (255,255). Adding CameraProfile blocked import. The original set passed application, readback and export on a JPEG working copy. Preview digests changed, median SDR luma rose from 212 to 227 and comparison flagged no additional risks. These checks cover rendering and diagnostics. Aesthetic quality across scenes remains unmeasured.

## Limits

58 automated tests, packaged STDIO, simulated export and isolated maintenance checks passed. Phone captures, additional camera models, CR2, CR3, RAF, ORF, RW2, HDR display appearance and Windows remain unverified. XMP support is partial. Profiles, external assets and mask transfer remain open. License and history reviews still gate public distribution. Unreleased.

Preferences and original trust were restored. Protected catalog, preset and input checks matched. The local upgrade to PKG 0.9.27 matched the tested payload and repeat setup made no changes. A fresh Codex process discovered 21 tools and returned HOST_NOT_RUNNING with Lightroom closed. No write test ran against the daily catalog.
