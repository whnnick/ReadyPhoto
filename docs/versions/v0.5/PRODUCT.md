# Professional editing on macOS · v0.2–v0.5

[Editing workflow](../v0.9.1/PRODUCT.md) · [Current acceptance](../v0.9.1/ACCEPTANCE.md)

[Maintenance](../v0.9/RELEASE.md) · [Current acceptance](../v0.9/ACCEPTANCE.md)

[Home](../../../README.md) · [Original plan](../v0.1/PLAN.md) · [Black-box acceptance](ACCEPTANCE.md) · [简体中文](PRODUCT.zh-CN.md)

One local 0.5.0-beta.1 build covers parts of four milestones. Virtual copies, revision checks and no-overwrite delivery still apply. The original plan retains the full targets.

## v0.2 Editing and versions

- On a trusted master, read `professional.variants` for up to the last 16 entries in host order. Identify the intended ID and pass the entire id/key pair to `create_virtual_copy.from_version`. Never assume order means recency. Leave the source intact. Check the working copy ID and revision before writing and use distinct operation IDs.
- Choose one adjustment per `apply_creative`. Supply five curve outputs at 0, 64, 128, 192 and 255 or one absolute hsl triplet for one of eight colors. The portrait, landscape and soft presets set texture, clarity and vibrance without reading personal presets.
- Read up to 64 entries in `professional.groups`. The mask action sets exposure by one-based index for an identifiable enabled group on the working copy, including inherited groups. Recheck other groups and render. Stop on ambiguous targets.
- Only with explicit consent for temporary module switching, use `create_ai_mask` with `allow_module_switch: true` and subject, sky or background. The window may appear briefly. Inspect edges and spill on each photo. Creation alone cannot establish accuracy.

## v0.3 Previews

The same grant and server process cache three recent rendered revisions. Pass 1–3 revisions from one source and 1–16 normalized points from the top left to `compare_previews`. Missing or mismatched geometry signatures and unequal dimensions are rejected. Returns sRGB samples and counts of pixels with any channel at 0 or 255. Counts can overlap and describe the SDR preview only. Sensor clipping and HDR highlights require separate checks.

## v0.4 Batches

Only on explicit folder requests, use `list_project_photos` on the trusted folder. Each page checks 24 direct JPEG candidates with optional orientation filtering. Follow nextOffset. Hidden files, links and _Final outputs are excluded. Import selected files only. Process 2–8 per batch. Keep the ordered paths and SDR export operation IDs. The collection action adds a working copy to a collection named ReadyPhoto followed by the specified key.

Pause between files. After restart, send original paths and the completed prefix of export IDs to `resume_project_batch`. Only skip verified files after checking persistent trust, input, receipt and output digests. Reopen remaining files. Inspect RESUME_REVIEW_REQUIRED and unfinished edits manually. Never automatically replay them. Clients retain the list and failure records.

## v0.5 HDR

Limited to decodable gain-map JPEGs in trusted projects. Verify gainMap, apply hdr to the copy and check HDR mode and current revision in readback before editing. Set hdr to true for _HDR_Final.jpg. The default _Final.jpg is SDR. Check both separately. SDR previews cannot establish HDR display performance.
