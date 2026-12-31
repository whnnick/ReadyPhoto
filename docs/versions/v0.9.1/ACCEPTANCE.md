# 0.9.1-beta.1 black-box acceptance · macOS

[Requirements and usage](PRODUCT.md) · [Earlier release gates](../v0.9/ACCEPTANCE.md) · [简体中文](ACCEPTANCE.zh-CN.md)

Apple Silicon, Lightroom Classic 16.0, isolated catalog, a real photo copy and synthetic fixtures. The final packaged executable ran `tests/host-pro.mjs workflow`, followed by recall after restarting Lightroom and MCP. The synthetic chart.readyphoto.xmp contained exposure +0.30, shadows +11 and texture +25. No personal preset library was used.

| Requirement | Host evidence | Limits |
|---|---|---|
| Named masks | Renamed a radial group to 雪地高光 and set −0.45 EV by name. Verified the name and exposure on a derivative of that version after restart. A missing name was rejected | Limited language coverage. Long names and complex AI combinations untested |
| Personal presets | Imported only exposure and shadows from XMP. Saved another preset, blocked overwrite, applied it to a second working copy and read shadows +12. Listing persisted after restart | Six basic controls only. No private Lightroom library scan |
| Cross-photo comparison | Two different native previews returned in order with different RGB samples. Same-source comparison rejected the pair | Three-photo limit untested on host. No automatic registration |
| Grouping | Three photos grouped with supplied labels and local Vision. Snow scene candidates included snow and generic labels such as liquid | Review the suggestions. No measured classification accuracy |
| Failed tasks | An invalid mask name produced a failure ID. The record survived restart and disappeared from the list on dismissal | No automatic retries, crash transaction recovery or background scheduler |

## Regression and delivery

- `npm test` compiled and passed 55 tests. Verified extracted binaries, signatures, dynamic links, XMP filtering, document type rejection and simulated standalone STDIO export. Simulated rollback and removal passed in a temporary home.
- Cold launches briefly activated the host for about 0.20 and 0.18 seconds, returned focus and ended minimized. Both preferences, persistent trust, four inputs, five existing outputs and 491 protected files matched.
- Upgraded user package 0.9.25 to 0.9.26. Installed contents matched the staged build. Codex settings unchanged. A fresh session discovered 21 tools. Unreleased, Windows untested. Independent clean-system testing, broader samples, HDR display checks and [open-source review](../v0.1/OPEN_SOURCE.md) remain.
