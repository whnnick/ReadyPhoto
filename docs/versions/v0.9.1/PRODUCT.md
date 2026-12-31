# macOS 0.9.1-beta.1 · Professional editing

[Formats, XMP and quality](../v0.9.2/PRODUCT.md) · [Current acceptance](../v0.9.2/ACCEPTANCE.md)

[Home](../../../README.md) · [Maintenance](../v0.9/RELEASE.md) · [Acceptance](ACCEPTANCE.md) · [简体中文](PRODUCT.zh-CN.md)

Follow the [JPEG copy workflow](../v0.5/PRODUCT.md). Upgrade the server and plug-in together. Verify selection and revision before every write. Import presets, analyze specified files or change existing masks only on explicit request. New project tools require matching persistent trust.

## Named masks

Read `professional.groups` on a verified working copy. Set a unique one-based group name with an `apply_creative` adjustment such as `{"type":"rename","index":1,"name":"Snow highlights"}`. Read the new revision and set absolute exposure with `{"type":"named","name":"Snow highlights","exposure":-0.45}`. Up to 64 groups and 18 UTF-8 bytes per supplied name. Exact matching rejects ambiguous, disabled or missing targets. Existing names over 36 bytes display as null. Refresh the groups after changes instead of relying on previous gradient IDs. Derive from originals or existing copies first.

## Personal presets

The preset argument of `personal_presets` supports save, import, list and apply. Save a name and settings from some or all current develop values. Apply with name, photo ID, expected revision and a fresh operation ID. Only specified values change. Duplicate names are refused. Local storage is scoped to the trust grant. Reauthorization does not migrate presets automatically.

- Import only user-designated direct `*.readyphoto.json` or `*.readyphoto.xmp` filenames. Example JSON is `{"exposure":0.3,"shadows":11}`.
- The packaged macOS build imports Camera Raw attributes Exposure2012, Contrast2012, Highlights2012, Shadows2012, Whites2012 and Blacks2012 from one RDF Description. Other fields are ignored. Empty imports fail. This does not access private preset libraries or reproduce the entire XMP look. Inspect returned values before applying and render afterward.

## Multiple photos

1. Send 2–24 explicit direct JPEG filenames to `group_project_photos`. Groups use SDR thumbnail brightness, red-blue difference and subject. The packaged macOS helper suggests local Vision labels at confidence 0.5 or above. Override with subject. Missing labels fall back to lighting. Source runs require supplied subjects. This step does not import or edit.
2. Test representative photos before adjusting each copy. In image mode call `render_preview` in one MCP process. Only three recent revisions are cached. Pass 2–3 distinct photos to `compare_project_previews`, each with revision and points. Supply 1–16 normalized top-left points per photo in matching count and semantic order. Returns ordered previews, sRGB samples and channel boundary counts after checking trust and source digests. Specify corresponding points yourself for different compositions. No automatic alignment.
3. Look for failureId after single or batch open errors, working copy write failures or render errors. Page through local records with `project_failures`, 20 at a time. Records include filenames, time, stage, status and operation ID when available. Inspect get_operation and existing outputs before reopening or using resume_project_batch. After review, pass the record ID as dismiss to remove just that record. No automatic replay, photo deletion or receipt changes. Preflight errors, lost trust and crashes may leave no record.
