# 1.2.0 · macOS black-box acceptance

[Features and protocol](PRODUCT.md) · [Baseline](../v1.1/ACCEPTANCE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

| Requirement | Results and evidence |
|---|---|
| Project isolation and styles | [Automated tests](../../../tests/queue.test.mjs) reject start and resume outside image mode and reject changed profiles on resume. Three local references loaded. Two were selected in the host run. Private files are excluded from source and kits. |
| Visual decisions | The visual case in the [isolated harness](../../../tests/host-pro.mjs) returned native previews of two distinct JPEGs over STDIO. The model inspected individual images and returned decisions through an isolated directory. A fully unattended Codex chat was not simulated. |
| Masks and correction | Lightroom Classic 16.0 created a subject mask on one virtual copy and a background mask plus radial gradient on another. Reduced excessive subject brightness on the first and refined color and background on the second. All six stages returned native previews. Six duplicate submissions returned STALE_FRAME. Both accepted exports matched receipt dimensions and digests. |
| Background and restoration | Cold launch took focus for about 0.17 seconds and returned it. No subsequent focus change was observed. The window did not remain minimized. Both preferences, original trust, 491 protected files, inputs and previous exports matched after testing. |
| Installation | 85 automated tests passed. Temporary home registration, simulated receipt maintenance and rollback passed. This account upgraded to receipt 0.9.34. Payload matched. Fresh Codex discovery listed 25 project image tools and reported HOST_NOT_RUNNING with Lightroom closed. |

Professional mode has not been stress-tested on large jobs or tested across every format, mask or power interruption. Earlier batch results serve as baseline only. Clients must drive decisions. The service cannot verify aesthetic judgment. Each photo supports one new AI mask, one gradient and one correction round. Fresh system and Windows acceptance remain open. [Distribution limits](../v1.0/LOCAL.md) remain including Apple signing, notarization, Adobe authorization and dependency review.
