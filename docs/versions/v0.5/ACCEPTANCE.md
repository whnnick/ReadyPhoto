# 0.5.0-beta.1 black-box acceptance · macOS

[Requirements](PRODUCT.md) · [Earlier acceptance](../v0.1/ACCEPTANCE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

Local tests used Lightroom Classic 16.0 on Apple Silicon with a separate catalog, a photo copy and fixtures. Unreleased. Windows untested.

| Requirement | Evidence | Open or missing |
|---|---|---|
| v0.2 Versions and editing | Derived from a listed version and matched its source ID. Verified curve and blue HSL readback, landscape look and export. Derived again with 19 radial groups and changed only group 11 exposure. Group summaries matched expectations and native render digest changed | Arbitrary named masks, personal presets, broader camera coverage and independent pixel checks per group |
| v0.2 AI | Created subject, sky and background separately on copies of one photograph, read back, adjusted exposure, previewed and exported | No ground-truth segmentation. Module changes may temporarily restore the window |
| v0.3 Sampling | Three revisions, two positions, different first and last RGB samples and channel boundary counts. Automated rejection of missing or different geometry | Cross-photo alignment and independent display calibration |
| v0.4 Batches | Dark and light pair. Restarted MCP and then Lightroom after the first export. Reversed order rejected. Correct order opened only the second image. Derived, adjusted and exported it in a separate subfolder. Five existing output digests matched. Collection addition passed. Automated rejection of changed input, output and trust | No automatic subject grouping, persistent failure queue or mid-file cancellation |
| v0.5 HDR | Initial stale revision on a gain-map chart. After automatic readback, applied −1 EV and exported both JPEGs. Core Image extended linear sRGB red at one highlight went from 3.822 to 1.910, with SDR at 0.673. Independently checked gain-map presence and absence on fallback | Camera HDR samples, target HDR screen, RAW and HEIC unverified |

## Evidence and release gates

- `npm test` compiled and passed 51 tests. `tests/verify-packages.sh` checked the extracted macOS user package, standalone STDIO and simulated export.
- Focus returned after about 0.18 seconds of activation on cold launch. No further activation during resumed edits or export. The window ended minimized. After normal quit, both preference files, original project trust and 491 protected files matched. The installed user package (0.5.24) matched the staged build. A fresh Codex session found 17 tools in project image mode. With Lightroom closed, get_status returned HOST_NOT_RUNNING.
- Run `tests/host-pro.mjs` only with backed-up preferences and dedicated isolated trust. Actions include batch, resume, version, tone, masks, subject, sky, background and hdr. All four input digests matched. MCP operated while locked but quit confirmation can block.
- Release still requires independent clean-system checks, broader samples and displays, packaging and [license review](../v0.1/OPEN_SOURCE.md). Local testing confers no distribution permission.
