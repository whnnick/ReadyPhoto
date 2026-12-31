# ReadyPhoto 1.0.0-rc.1 · local macOS candidate

[1.0 local use and privacy](LOCAL.md) · [1.0 acceptance and release gates](LOCAL-ACCEPTANCE.md)

[RC3 native Develop and preset exchange](RC3.md) · [RC3 black-box checks](RC3-ACCEPTANCE.md)

[RC2 Develop coverage and usage](RC2.md) · [RC2 black-box checks](RC2-ACCEPTANCE.md)

[Home](../../../README.md) · [Acceptance and blockers](ACCEPTANCE.md) · [Maintenance](../v0.9/RELEASE.md) · [简体中文](PRODUCT.zh-CN.md)

This candidate combines two stages without separate 0.9.4 or 0.9.5 releases. It retains [trusted project and format limits](../v0.9.2/PRODUCT.md), [preset preflight](../v0.9.3/PRODUCT.md) and [professional workflows](../v0.9.1/PRODUCT.md). Acceptance targets the packaged Apple Silicon server with its matching plug-in. Installer receipt 0.9.29 continues the upgrade sequence. The MCP handshake and plug-in identify the application version.

## 0.9.4 · Local edits and presets

Pass matching revisions, normalized points and an optional radius of 1–32 preview pixels to compare_previews. Each patches entry reports mean sRGB for a square clipped to image bounds, channel deltas from the first revision and the percentage of pixels changing by at least eight levels in any channel. Omit radius for the existing point and whole-frame checks.

- Sample both cheeks in similar light, avoiding eyes and reflections. Check casts, texture and native renders without a universal skin target.
- Sample inside a mask, on either side of its edge and farther away. Vary only that mask’s exposure. Patch changes cannot establish exact segmentation. AI actions still require permission to switch modules.
- XMP adds ConvertToGrayscale, purple and green defringe amounts and paired hue bounds. Use inspect before import. Unknown fields block saving by default. No presets are installed in private libraries. Camera profiles, external LUTs, AI and local masks cannot be fully transferred.

## 0.9.5 · Background use and recovery

Consecutive opens under the same persistent trust in one server process skip repeated minimization. The cold-start helper skips additional activation when it sees Lightroom in front. Host dialogs and Develop transitions can still affect focus. The server allows up to ten seconds between request consumption and grant creation. Verify selection and revision.

MCP cancellation can stop queued copies, edits, renders, exports or advances before dispatch. After dispatch the server continues recording outcomes without forcing Lightroom to quit or promising rollback. Keep operation IDs across interruptions. Check get_operation, working copy, revision and output. Neither UNKNOWN nor NOT_FOUND justifies automatic replay. Trusted opens reclaim well-formed stale requests only after their deadline plus five seconds. Resume batches from a verified completed prefix.

## Local data

Persistent trust binds the catalog and project. Revoke it before retiring a project. Idle timeout and uninstall retain paths, receipts, presets, failure records and outputs. Image mode gives previews to the client, which may forward them to a model provider. Enable only with trusted clients and inputs. Deletion, support and distribution guidance remain release requirements.
