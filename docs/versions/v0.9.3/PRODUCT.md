# 0.9.3-beta.1 · macOS cameras and preset checks

[macOS 1.0 release candidate](../v1.0/PRODUCT.md) · [Black-box checks and release blockers](../v1.0/ACCEPTANCE.md)

[Home](../../../README.md) · [Originals and HDR](../v0.9.2/PRODUCT.md) · [Acceptance and release gaps](ACCEPTANCE.md) · [简体中文](PRODUCT.zh-CN.md)

## Camera and phone originals

Use a trusted project, a separate virtual copy and full-size JPEG delivery. CR2, CR3, RAF, ORF and RW2 must pass system decoding, host rendering and delivery verification. Record results by camera and sample. Stop on mismatched dimensions, revision or capture metadata. Never rename a format, edit a source or bypass verification to deliver a file.

Check gainMap for phone HEIC. When HDR is requested, enable HDR on the working copy, verify readback and export gain-map JPEG and SDR JPEG separately. SDR previews cannot establish display highlight luminance.

## XMP preflight

Place a preset copy at the trusted project root and call personal_presets first.

```json
{"preset":{"action":"inspect","file":"look.readyphoto.xmp"}}
```

INSPECTED returns settings, extra and unsupported without saving. Review omissions before import with a fresh name. Use allow_partial only with explicit consent. A nonempty CameraModelRestriction is reported. The three parametric curve splits must appear together in strictly increasing order within 1–99. Lens vignette amount and midpoint and post-crop vignette style are also recognized. See [field limits](../../../src/preset.ts). External profiles, LUTs, AI and local masks are outside the parser. Verify readback and rendered previews after application even if preflight passes.

## Scene review

Pass matching geometry to compare_previews in chronological order. Review reviewAgainstFirst and the 3×3 regions together. LOCAL_HIGHLIGHT_LOSS or LOCAL_SHADOW_LOSS indicates a rise of at least five percentage points in a tile’s reported near-white or near-black share. Unreported tiles count as zero. Examine actual pixels and adjacent areas to distinguish light sources, dark backgrounds and snow from subject texture. Alerts never trigger automatic edits.
