# ReadyPhoto 1.0.0-rc.3 · Native Develop and preset exchange on macOS

[Home](../../../README.md) · [Black-box acceptance](RC3-ACCEPTANCE.md) · [RC2 baseline](RC2.md) · [简体中文](RC3.zh-CN.md)

Unreleased local candidate for Apple Silicon, Lightroom Classic 16.0 and process version 15.4. Reviewed the local SDK 16 references for LrDevelopController, LrPhoto and LrApplication. RC2 limits still apply unless updated here.

## Native controls

Use apply_native_develop only on a verified working copy in a persistently trusted project. Pass the current photo_id and expected_revision, a fresh operation_id and allow_module_switch=true only with explicit permission to enter Develop. Supply one action per call. Verify the selection, settings and native previews before and after. The window may come forward. Skip this tool for background-only work and avoid manual selection changes during a switch.

| Action | Behavior and limits |
|---|---|
| `{"type":"auto"}` | setAutoTone. Allows six tone fields, vibrance and saturation. Four inactive legacy fields may disappear in Develop. Only observed transitions to defaults are allowed on return to Library. |
| `{"type":"wb"}` | setAutoWhiteBalance. Checks Auto, WB fields and auto version. An identical result may prevent verification. |
| `{"type":"denoise","amount":35}` | Eligible RAW or DNG only, amount 1–100. Checks availability, amount, filter record and AI update state. Allows conventional color noise reduction to drop to zero. Rejects existing nonempty filter records. |
| `{"type":"blur","amount":35,"bokeh":"circle"}` | Requires no existing blur or depth settings. Waits for depth computation and checks amount, bokeh and depth data. Amount 1–100. The other accepted shapes soapbubble, blade, ring and anamorphic lack individual host checks. |

Only SDR copies without pending AI updates qualify. The server waits up to 45 seconds. Module changes are not atomic. After a timeout or failed verification, never automatically retry a write. Check get_operation and reread the copy. Preserve uncertain results and derive another copy from the master if necessary. No direct catalog database writes.

## Mask refinement

New radial gradients accept feather (0–100) and angle (−90 to 90 degrees). An apply_creative adjustment such as `{"type":"light","index":1,"highlights":-15,"shadows":12,"whites":-8,"blacks":5}` uses absolute values within ±100 and preserves omitted controls. Check revision and group index, then inspect professional.groups and native pixels. Geometry requires client placement. The documented people and landscape subtypes did not automatically produce readable groups on these samples. No unattended selection of facial parts or landscape components.

## XMP and recovery

- personal_presets inspect and import accept a named .xmp directly inside the project (up to 1 MiB). Handles multiple top-level RDF descriptions, scalars, booleans and point curves. Duplicate settings are rejected. Inspect unsupported first. Never discard unknown fields without approval. Use action=xmp and name for RDF/XML containing saved supported fields. No sidecar writes or private preset installation. File names, preset names, copyright, profiles, LUTs, masks, AI data and unsupported fields do not round-trip in full. SDK applyDevelopPreset consumes preset objects. Safe native import of arbitrary external XMP remains unverified.
- Keep the SDR export operation_id after each completed photo. On interruption pass the original ordered paths and contiguous completed prefix to resume_project_batch. It checks trust, original bytes and delivered bytes. Stop for review if order or files differ. The remaining batch starts at index 1. Review in-flight writes separately.
