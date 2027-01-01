# ReadyPhoto 1.3.0 · Adaptive professional editing

[简体中文](PRODUCT.zh-CN.md) · [Acceptance](ACCEPTANCE.md) · [Setup and trust](../../../README.md)

> Inspect each photo in my style. Keep the framing. Allow temporary Develop switching for AI masks. Adjust local areas as needed and inspect each native render. Export approved SDR JPEGs and flag uncertain results.

## Who reviews the image

New trusted project jobs in image mode default to professional editing. Keep the same vision-capable MCP client connected. It uses previews and [optional local styles](../v1.2/PRODUCT.md) to choose regions, strength and when to stop. Previews, filenames and style data may reach its model. The plug-in executes and verifies edits. Use `professional:false` for automatic tone adjustments only. Connections without images default to quick mode. Resumed jobs retain their original mode.

## Workflow and safeguards

1. On explicit instructions to edit and export, call `project_queue` with task fields `action:"start"` and absolute `paths`. Only supply `allow_module_switch:true` with permission. Cold launch and AI selection may briefly reveal the window.
2. Call `refine_photo` with the job ID. Include the current ticket in each reply. Use `edit` first with an optional 1-based `look`, absolute `values` or `masks`. Use `correct` on subsequent frames to change settings, add masks or revise exposure by owned index. Omit masks when unnecessary.
3. Compare subject, color, highlights and edges each round and inspect `checks`. Use `accept` when satisfied. Use `skip` for review if progress stalls or selection looks wrong. Each ticket is single-use with a ten-minute wait per frame. Repeated renders, failed readback or interruptions cannot auto-approve export. Partial edits may remain on the virtual copy.

Mix these entries in the `masks` array. Local exposure uses SDK units from −2 to 2 in steps of 0.01. Use nonzero values for new masks.

- `{"kind":"subject","exposure":0.08}` also supports sky and background.
- `{"gradient":"radial","points":[20,10,70,80],"localExposure":0.05}` uses integer coordinates from 0 to 100 for top left and bottom right. Use linear for full and zero strength endpoints or combined for both sets in order.
- `{"index":1,"exposure":0.04}` addresses only an owned index in the frame. Legacy maskExposure works with a single AI mask.

No creative quota or fixed correction count applies. The current protocol verifies up to 64 groups including inherited groups. Plans exceeding that capacity are refused. Judge selection quality on the render, independently of count.

For each white balance change, send both `Temperature` and `Tint` for RAW or both `IncrementalTemperature` and `IncrementalTint` for JPEG. An `INVALID_DECISION` has not executed. Fix the request while its ticket remains valid. Fetch the current frame again on `STALE_FRAME`.
