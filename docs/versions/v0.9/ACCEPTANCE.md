# macOS 0.9.0-beta.1 black-box acceptance and v1.0 gaps

[Maintenance](RELEASE.md) · [Original requirements](../v0.1/PRODUCT.md) · [Editing acceptance](../v0.5/ACCEPTANCE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

Local, unreleased beta for Apple Silicon, Lightroom Classic 16.0 and Codex. Windows deferred. The original v0.6–v1.0 scope emphasizes maintenance and reliable delivery. Supported image formats and AI selection accuracy are unchanged.

| Requirement | Result | Evidence and limits |
|---|---|---|
| v0.6 Maintenance | Partial | Real update from 0.5.24 to 0.9.25. Repeated setup skipped. Doctor, receipt, full installed contents and existing trust verified. A new Codex session discovered 17 tools and get_status returned HOST_NOT_RUNNING with the host closed. Codex configuration digest unchanged |
| v0.6 Recovery and removal | Simulation passed | `bash tests/maintenance.sh "$OLD_KIT" "$NEW_KIT"` uses real PKGs and a temporary home with simulated Installer writes, receipts and process checks. Verified recovery after installation failure, downgrade refusal, blocking removal on added files, successful removal and retained settings. No fault injection or removal on the daily installation |
| v0.9 Standalone runtime | Local pass | `npm test` compiled and passed 51 tests. Verified package extraction, arm64, dynamic links, executable signatures and standalone simulated STDIO export. The PKG itself is unsigned and unnotarized. Six kit files plus a checksum manifest. Reusing the output directory was rejected |
| v1.0 Core regression | Listed isolated host cases passed | `tests/host-pro.mjs` actions resume, tone and hdr. Focus returned after about 0.23 seconds on cold launch. No further activation during edits. Window ended minimized. Reversed batch rejected, second photo delivered, curves, HSL, three-preview sampling, collection and dual export passed. Chart linear red at one point measured 3.822 on input, 1.910 at −1 EV and 0.673 on SDR |
| Data protection | Passed | Both preferences and original trust restored. Digests unchanged for 491 protected files, four inputs and five prior outputs |

## Remaining release work

1. Test first installation, plug-in loading, Codex registration, real rollback and removal on a separate Mac without developer tools. Define source and binary distribution scope and record downloaded package prompts separately.
2. Evaluate broader camera samples, captured HDR on target displays and AI selection edges. Full editing goals still include arbitrary named masks, personal presets, cross-photo alignment, subject grouping, persistent failure queues and mid-file cancellation. RAW and HEIC are outside this build.
3. Complete [license and distribution review](../v0.1/OPEN_SOURCE.md), history identity cleanup and final artifact checks before publication. The original cross-platform goal also requires Windows runtime, MSI and core workflow acceptance.
