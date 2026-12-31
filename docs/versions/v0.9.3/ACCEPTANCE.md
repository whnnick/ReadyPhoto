# 0.9.3-beta.1 · macOS black-box checks

[Requirements](PRODUCT.md) · [Earlier samples](../v0.9.2/ACCEPTANCE.md) · [Maintenance](../v0.9/RELEASE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

2026-12-30, Apple Silicon, Lightroom Classic 16.0, isolated catalog and separate trust in the current account. Isolated [camera](https://github.com/drewnoakes/metadata-extractor-images) and [phone](https://github.com/ianare/exif-samples) samples matched their Git blob IDs. Fixtures, output and personal settings are excluded from distribution.

## Originals and phone HDR

The packaged [cameras test](../../../tests/host-pro.mjs) checked master identity, virtual copy creation, exposure readback, two native renders, comparison at matching geometry, dimensions, capture metadata, gain map and output digest. Results cover individual files. The first pass enabled HDR on the phone sample only and reduced exposure by one stop. RAW samples received +0.25 EV to exercise alerts. These values are test inputs only.

|Sample|Size|Delivery|
|---|---|---|
|iPhone 13 Pro Max HEIC|3024×4032|HDR and SDR passed|
|Canon EOS 350D CR2|3456×2304|SDR passed|
|Olympus E-410 ORF|3648×2736|SDR passed|
|Panasonic DMC-LX7 RW2|3648×2736|SDR passed|
|Canon EOS R3 CR3|6000×4000|SDR passed after fix|
|Fujifilm X-E1 RAF|4896×3264|SDR passed after fix|

CR3 and RAF delivery stopped at metadata verification on the first pass. The original parser did not recognize either container. ImageIO now reads capture fields from the same input bytes and rejects missing make, model or capture date. One RAF retest returned PROJECT_UNAVAILABLE before writing. A fresh isolated session followed environment checks.

Independent Core Image decoding at quarter dimensions in extended linear sRGB measured maximum channel peaks of 3.16 for the phone original, 1.57 for HDR and 0.62 for SDR. Display luminance remains untested.

## XMP and scene checks

- The revised extended test added parametric splits of 20, 50 and 80 to the [previous preset](../v0.9.2/ACCEPTANCE.md). Preflight reported CameraProfile and default import blocked that variant. The remaining combination passed save, virtual copy application, revision and settings checks, preview and export. Snow median luma rose from 212 to 227. Individual vignette settings lack host verification.
- Visual preview checks covered an indoor scene where near-black pixels rose from 2.02% to 2.98%. The first rule missed this. Recomputing on the same renders with the new rule flagged shadow loss. Channel saturation increased slightly in flowers and triggered a warning in berries at 4.72% to 6.18%. Dark still life and backlit trees retained deep shadows. Screen text retained high contrast. Warnings alone cannot verify subject fidelity or aesthetic quality.
- 62 automated tests, standalone executable, packaged XMP checks and simulated maintenance in a temporary home passed. First-pass focus monitoring recorded an extra host activation of about 2.1 seconds beyond cold start. The cause is unknown. Uninterrupted background operation remains unverified.

After both sessions, preferences and trust were restored. Checks matched 491 protected files, test inputs and existing outputs. The local PKG 0.9.28 upgrade matched the retested build. A fresh Codex process discovered 21 tools and reported HOST_NOT_RUNNING with Lightroom closed. No write test used the daily catalog.

## Before v1.0

1. Define macOS launch scope. Full XMP profiles, external assets and local masks remain open. Verify skin tones, AI selection edges, additional cameras and target HDR displays.
2. Retest consecutive opens, background focus, recovery and cancellation within a photo. Verify first installation, registration, actual failure rollback and removal on a clean Mac without developer tools.
3. Review Adobe territory, distribution and AI permissions, prepare clean public history and check dependencies, trademarks and final artifacts against the [open-source checklist](../v0.1/OPEN_SOURCE.md). Define distribution for unsigned, unnotarized packages. Windows requires independent acceptance. Unreleased.
