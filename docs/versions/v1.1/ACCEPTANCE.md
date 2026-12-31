# 1.1.0 · macOS black-box acceptance

[Requirements and usage](PRODUCT.md) · [Baseline](../v1.0/LOCAL-ACCEPTANCE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

| Requirement | Evidence and scope |
|---|---|
| Manifest, pagination and exclusive execution | [Automated checks](../../../tests/queue.test.mjs) cover 35 inputs, 32-row pages, concurrent job and duplicate rejection, prior delivery exclusion, pause and cancellation. All 81 tests passed. |
| Safe recovery | A simulated dead worker left editing, exporting and unverified completed items in review. Replacement trust cannot resume the previous grant's job. |
| Installation and configuration | The [clean-home check](../../../tests/clean-home.sh) expanded the actual PKG and registered through Codex CLI. Tool counts were 12 without a project and 24 with one. Packaged STDIO and simulated exports passed. [Maintenance tests](../../../tests/maintenance.sh) used real payloads and simulated receipts for 0.9.32 to 0.9.33 upgrade, rollback and uninstall. |

## Host procedure

The [manual driver](../../../tests/host-pro.mjs) requires a prepared isolated environment. Back up preferences first and stage test trust. Use only copies in the isolated catalog. Run queue and queue-resume in separate processes. The first trial exposed a 45-second deadline on ordinary calls that delayed plug-in acceptance. The corrected worker uses 20 seconds for ordinary calls and 45 for previews and exports.

## Limits

No fresh Mac or Windows acceptance. Capacity depends on local resources. No power loss or crash during Lightroom writes was simulated. Preview checks cannot establish aesthetic quality across photos. [Previous distribution caveats](../v1.0/LOCAL.md) remain, including unsigned and unnotarized distribution and outstanding Adobe and dependency reviews.

## Lightroom Classic 16.0 · interruption and retry

- The 19-item run used five JPEGs, three HEICs and eight RAW files, followed by two JPEG copies and one damaged input. The isolated MCP server was killed after 16 deliveries with Lightroom still running. A new process reported interrupted and resumed without reprocessing the verified 16.
- Item 19 returned INVALID_SOURCE. After fixture repair, retry preserved all 18 prior records. All 19 distinct export operations matched file SHA-256 and dimensions. Automated comparison reported no regressions. The fixtures include duplicate material and were not individually graded.
- Cold launch briefly took focus for about 0.21 seconds and switched back. No further activation was recorded during the first batch. Both preferences, original persistent trust, 491 protected files, test inputs and existing deliveries matched after normal shutdown and restoration.

## Uninterrupted batch boundary

The same payload also ran queue-continuous with 17 distinct paths alternating copies of two JPEG fixtures. A single submission moved from 16 done and one pending into editing item 17 without another approval. All 17 output digests matched receipts. The focus trace recorded only a single cold-launch activation of about 0.20 seconds. Preferences, trust, protected files, inputs and previous outputs matched after shutdown. This exercises the boundary without establishing sustained performance on hundreds of photos.

This Mac upgraded from receipt 0.9.32 to 0.9.33. Installed files matched the tested payload and repeated setup was skipped. Fresh Codex discovery returned 24 tools including project_queue and HOST_NOT_RUNNING with the host closed. Grant and client configuration digests matched.
