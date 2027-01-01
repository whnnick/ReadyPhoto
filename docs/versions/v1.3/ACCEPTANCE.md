# 1.3.0 black-box acceptance · 2027-01-01

[Product requirements](PRODUCT.md) · [简体中文](ACCEPTANCE.zh-CN.md)

## Passed

- Local upgrade from 1.2.0 to 1.3.0 matched the PKG payload and receipt 0.9.35. A fresh Codex connection listed 25 tools with unchanged configuration and project trust.

- Default professional mode. Tested the packaged server and plug-in on Apple Silicon with Lightroom Classic 16.0 in an isolated catalog. Image mode allowed module switching and omitted professional. Reviewed native previews of a virtual copy of a snow scene JPEG.
- Local edits. Four groups initially, ten after the first correction and eleven after the second. Final groups comprised subject and background AI selections, seven radial and two linear gradients. Revised exposure on groups 1, 4 and 10 by index. No quality warnings across three rounds. All four ticket replays were rejected.
- Export after acceptance. The queue completed. Original and JPEG measured 4110 × 5480. Output SHA-256 matched the receipt. Preferences and original project trust were restored. Checks passed on 491 protected files, inputs and prior outputs.
- Build and automation. All 87 tests passed in both development and public source trees, including repeated decisions, inherited group protection and overflow rejection. Fresh home and maintenance simulations passed with real payloads and simulated installer receipts, including rollback and uninstall.

## Partial and untested

An earlier build intermittently timed out reading new gradients and withheld export. With longer polling and full settings verification, two runs reached ten groups. One test client submitted tint alone and was refused. Supplying the temperature pair completed the workflow above. A separate diagnostic cold start crashed for an undetermined reason. The final run needed an extra minimize call. Automatic focus restoration remains unreliable.

Only the stated sample was verified. The 64-group boundary, extended batches, all AI edges and Windows remain untested on host. Client visual review is required and aesthetic quality varies. No Apple Developer ID signature or notarization. Adobe terms and transitive dependency review remain open. Test results confer no permissions.
