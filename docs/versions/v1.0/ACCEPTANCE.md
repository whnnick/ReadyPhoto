# 1.0.0-rc.1 · macOS black-box acceptance

[1.0 local use and privacy](LOCAL.md) · [1.0 acceptance and release gates](LOCAL-ACCEPTANCE.md)

[RC3 native Develop and preset exchange](RC3.md) · [RC3 black-box checks](RC3-ACCEPTANCE.md)

[RC2 Develop coverage and usage](RC2.md) · [RC2 black-box checks](RC2-ACCEPTANCE.md)

[Requirements and usage](PRODUCT.md) · [Prior format matrix](../v0.9.3/ACCEPTANCE.md) · [Distribution review](../v0.1/OPEN_SOURCE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

2026-12-30, Apple Silicon, Lightroom Classic 16.0. Tests used an isolated catalog, copied inputs, separate project trust and packaged STDIO. The [host harness](../../../tests/host-pro.mjs) requires matching test catalog and trust. Earlier results are historical only.

## Professional editing

- portrait used a JPEG copy of the [scikit-image portrait](https://github.com/scikit-image/scikit-image/blob/v0.24.0/skimage/data/astronaut.png). An XMP with texture −5, exposure +0.15, purple defringe amount 2 and monochrome off passed import, virtual copy application, receipt, revision, texture and export checks. Two 11×11 cheek patches showed mean RGB changes of (5.6,6.5,7.1) and (6.4,6.9,7.3). Diverse skin tones and mixed lighting remain untested.
- edges created an AI subject mask on a snow-scene copy and applied −0.65 EV. Preview and collision-safe export passed. Changed pixels reached 100%, 0% and 0% in the center and two background patches. At the midline of a 768×1024 preview the dark silhouette spanned x=327–446 and visible changes x=326–447. Outer edges differed by up to about five pixels on three other scanlines. The silhouette is an approximation. Hair, background and sky accuracy remain open.
- The first cold launch logged two activations. The revised helper skips its activation if it observes the host already in front. Warm switches showed no extra activation.

## Background operation, recovery and installation

- The final interrupt run logged one cold activation of about 0.17 seconds and returned focus. MCP cancellation cleared a queued preview. Only the isolated ReadyPhoto reader child was terminated. Lightroom stayed running. After 19 seconds a new process opened a different photo and verified its master without replaying writes. Neither forced Lightroom termination nor undo during a write was tested here.
- Both sessions backed up preferences before launch and restored both preference files and original trust afterward. All 491 protected files matched the baseline. Input and existing output checks passed.
- 67 automated tests passed, repeated after offline dependency installation in a clean source directory. Packaged STDIO, simulated export, payload checks and temporary-home simulated upgrade, rollback and removal passed. Real upgrade to receipt 0.9.29 matched the final build. Repeat setup made no changes. A fresh Codex process found 21 tools and returned HOST_NOT_RUNNING with Lightroom closed. No test writes used the daily catalog.

## Public distribution remains blocked

The lockfile matches the inventory. License texts for ten of eleven local runtime dependencies were collected for internal review. The libvips license, corresponding sources, replacement checks and final notices remain open. Binary path matches belonged to upstream build accounts. Checks found no local personal identifiers or complete private key payloads. Internal history includes 39 commits with nongeneric identities. The scanner also flagged a client configuration path in a simulated installation test. Do not publish internal history directly.

Written Adobe territory, distribution and AI inference clearance remains unconfirmed. Review licenses, trademarks, privacy and user terms before distribution. The package lacks distribution signing and notarization. First install, failure rollback and removal on a clean Mac without developer tools remain untested. Windows is deferred. Full XMP, broader selection accuracy, HDR displays and long-batch failure regression remain open. No remote publication.
