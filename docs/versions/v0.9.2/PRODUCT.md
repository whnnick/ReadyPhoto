# 0.9.2-beta.1 · macOS formats and development

[Camera checks and XMP preflight](../v0.9.3/PRODUCT.md) · [Current acceptance and release gaps](../v0.9.3/ACCEPTANCE.md)

[Home](../../../README.md) · [Maintenance and rollback](../v0.9/RELEASE.md) · [Previous workflows](../v0.9.1/PRODUCT.md) · [Acceptance](ACCEPTANCE.md) · [简体中文](PRODUCT.zh-CN.md)

## Project originals

Persistent trust in the packaged macOS build binds one folder and one catalog. Authorized clients can request direct JPEG, HEIC/HEIF and selected RAW children. Revoke before upgrading if the additional types should remain inaccessible. Manual selection and one-time approval remain JPEG-only. Keep unrelated files outside trusted folders.

- JPEG limit 32 MiB, new types 64 MiB, decoded limit 64 megapixels. Recognized RAW extensions include NEF, ARW, DNG, CR2, CR3, RAF, ORF and RW2. Both macOS decoding and Lightroom must support the specific camera. See acceptance for measured coverage.
- Use existing open, grouping and resume tools. Import in place without transcoding the original. ImageIO checks type, orientation and dimensions and supplies grouping thumbnails. Lightroom produces actual development renders. Use supported process versions and online, uncropped photos. Import adds catalog records. The host may read existing XMP sidecars.
- Check file, raw, gainMap, workingCopy, availability and revision with get_selected_photos. The first RAW read waits for two consistent revisions. Reread on STALE_REVISION without automatically replaying writes. Derive a virtual copy before editing.
- RAW permits an HDR development attempt without implying HDR source content. JPEG and HEIC require a detected gain map. Apply hdr explicitly and check readback before requesting gain-map JPEG via hdr=true in export_photos. Default output is SDR JPEG. Check each separately. Names retain the original stem plus _Final or _HDR_Final. Dimension and metadata mismatches block delivery. Arbitrary HDR encodings, cropping and source format delivery are outside scope.

## XMP coverage

On explicit request place a *.readyphoto.xmp copy in the trusted root. Use personal_presets with preset.action=import, file and a new name. Limit 1 MiB. Use one RDF Description with Camera Raw numeric attributes, scalar elements or point sequences. Supports basic tones, texture, clarity, dehaze, vibrance, saturation, HSL, selected color grading, sharpening, noise reduction, grain, vignette, calibration and composite and individual RGB curves. See the [exact field ranges](../../../src/preset.ts).

Only verified numeric adjustments are imported. Descriptive metadata such as names and versions is ignored. Unsupported settings return UNSUPPORTED_PRESET_FIELDS without saving by default. Use allow_partial=true only after explicit acceptance of omissions. Inspect the reported list. Curves require 2–32 points with strictly increasing inputs. Invalid ranges and malformed curves fail. Camera profiles, external resources, local masks, AI selections and arbitrary XMP cannot be reproduced fully. No installation or private preset library changes occur.

Supported settings are submitted in one revision-checked working-copy write. Stop on readback or source mismatch. Render again to evaluate. Check the copy and operation receipt after failure. Do not assume automatic undo.

## Editing quality checks

The quality field from render_preview reports SDR luma percentiles, near-white, near-black and channel saturation fractions, and a 3×3 detail review. Regions use one-based rows and columns from top left and percentages. Pass revisions of one source to compare_previews in before/after order. Inspect reviewAgainstFirst for increased highlight, shadow or channel clipping and reduced contrast. Consider the scene and local samples before editing. Snow, night scenes and high-key portraits need individual judgment. These statistics cannot measure sensor clipping or display HDR peaks.
