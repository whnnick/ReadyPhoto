# ReadyPhoto 1.0.0-rc.2 · macOS Develop coverage

[Home](../../../README.md) · [Black-box checks](RC2-ACCEPTANCE.md) · [RC1 baseline](PRODUCT.md) · [简体中文](RC2.zh-CN.md)

Unreleased local candidate. This review uses the [Adobe Develop guide](https://helpx.adobe.com/lightroom-classic/help/develop-module-options.html), the SDK 16 LrDevelopController, LrPhoto and LrCatalog references and settings read from an isolated catalog. The table describes interface coverage. See acceptance for tested combinations. Develop settings APIs are experimental. Keys and coupled changes may vary. Verification targets Apple Silicon, Lightroom Classic 16.0 and process version 15.4.

## Usage

1. Open a trusted source, check its name and version and create a working copy. Inspect professional.panel, hsl, curve and groups in get_selected_photos. Available fields vary by image. Never assume missing values are zero.
2. Pass photo_id, expected_revision, a fresh operation_id and absolute values such as `{"Texture":12,"Dehaze":4}` to apply_develop_panel. Pair Temperature (2000–50000) with Tint (±150) for RAW or IncrementalTemperature with IncrementalTint (±100) for rendered files. Never mix pairs. Supply all four normalized CropLeft, CropTop, CropRight and CropBottom values together, retaining at least 5% on each axis. Crop only trusted working copies derived from uncropped originals. See [field limits and precision](../../../src/preset.ts).
3. Use action=capture, name, photo_id, expected_revision and fields such as `["Texture","Dehaze"]` in the personal_presets preset object. Save selected numeric fields, HSL or the master point curve. Capture old target values before applying a reference. Restore by applying the saved values with a fresh operation ID and current revision. This cannot restore automatic modes, history, masks or omitted fields. Custom XMP white balance requires paired numbers. Use inspect first. Unknown fields block import by default.
4. For apply_creative use an adjustment like `{"type":"detail","index":1,"texture":-20,"clarity":5,"saturation":10,"contrast":8}`. Target an active group by index at the current revision. Omitted values stay unchanged. Inspect native previews. After failed verification check get_operation and reread the copy before proceeding. Never assume rollback or retry blindly.
5. Persistent trust accepts 2–16 images, temporary approval 2–8. Check file, index and revision in sequence. Trusted request windows are at most 20 seconds for ordinary operations and 45 for rendering or AI. Expiry, authentication and replay checks remain. Cold starts may briefly activate once. Module changes and dialogs can affect focus.

## Develop checklist

| Area | Coverage and boundaries |
|---|---|
| Basic and profiles | Paired white balance, six tone controls, texture, clarity, dehaze, vibrance, saturation and monochrome. No auto tone, auto WB, eyedropper, profile selection or amount. |
| Curves | Parametric regions and splits, master and RGB point curves and saturation refinement. Selective capture covers the master curve and readable numeric values. |
| Mixer and grading | Eight HSL colors, gray mixer values, shadows, midtones, highlights, global grading, blending and balance. No point color sampling. |
| Detail and Enhance | Sharpening, radius, detail, masking, luminance and color noise reduction. No AI Denoise, Raw Details or Super Resolution. |
| Optics | Automatic chromatic aberration correction, purple and green defringe, manual distortion and vignette. No automatic lens profile matching. |
| Crop and transform | Rectangle, angle, horizontal and vertical perspective, rotation, scale, aspect and offsets. No Upright, guides, flip, reshape or automatic constraints. |
| Effects and calibration | Post-crop vignette, grain, Glow, shadow tint and primary hue and saturation. No process version changes. |
| Masks | Radial, linear, fixed combination, subject, sky, background, naming, exposure and four local adjustments. No arbitrary boolean operations, brush, range, facial parts, objects, landscape components or pixel accuracy guarantee. |
| Remove and Lens Blur | No heal, clone, generative removal, red eye, reflections, distracting people or depth editing. |
| HDR, proof and delivery | Selected gain maps and RAW can enable HDR. Limited HDR and SDR outputs, sRGB previews. No HDR display measurement, complete SDR mapping, soft proofing or universal format support. |
| Presets and versions | Project presets, partial XMP, virtual copies, comparisons and sequential batches. No private library migration, LUTs, complex mask import, native history rollback, snapshots, live sync or arbitrary reset. |

## SDK and implementation boundaries

LrDevelopController includes setAutoTone, setAutoWhiteBalance, addPointColorSwatch, setLensBlurBokeh and createNewMask. They depend on Develop context or the current target. setSelectedSpotParams also needs a selected spot. setEnhance involves asynchronous work. Background target binding, completion and side effects remain unverified for the new operations, so RC2 does not invoke them. Existing AI masks require explicit module-switch consent. The reviewed documentation did not establish a stable way to address eyes or teeth directly. LrPhoto offers snapshots. Selective restore uses only project data. Omitted controls may be possible with further integration.
