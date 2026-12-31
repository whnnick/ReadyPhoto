# macOS 1.0.0-rc.2 black-box acceptance

[Coverage and usage](RC2.md) · [Previous checks and distribution limits](ACCEPTANCE.md) · [简体中文](RC2-ACCEPTANCE.zh-CN.md)

Unreleased local candidate. Apple Silicon, Lightroom Classic 16.0, isolated catalog and packaged server and plug-in. Ten final-build cases from the [host runner](../../../tests/host-pro.mjs) used test copies with revision, native preview and output checks. A changed preview digest shows a rendering change. It cannot measure the contribution of each slider or aesthetic quality.

| Requirement and case | Verified scope |
|---|---|
| Basic, grading, calibration · color | JPEG relative temperature 8, tint 4, texture, clarity, dehaze, midtones, blending and red primary. Readback and 512 × 512 output. |
| Detail and optics · optical | CR2 at 5200 K, tint 10, lateral CA, sharpening and radius, luminance and color noise reduction, vignette and grain. Output 3456 × 2304. |
| Effects · glow | Glow 18 with range, spread, warmth, direction, softness and style 1 read back together and exported. |
| Geometry · transform and framing | Rotation 1.2, vertical 3, scale 108 and manual distortion 2 produced 4110 × 5480. A separate 10% crop on each side took 1600 × 1200 to 1280 × 960. |
| Versions and presets · reference | Captured texture 12 and dehaze 4 on a portrait copy, applied to another image copy, read back, reapplied previously captured values and verified. |
| Local controls · local and masks | Read back radial texture, clarity, saturation and contrast, verified preview change and export. Separately derived a copy with 19 groups, changed only exposure on group 11 and checked group summaries. |
| HDR · hdr | Enabled HDR on a gain-map JPEG and adjusted exposure. Verified a gain map in the HDR output and its absence in the SDR output. |
| Batch · sixteen | Five JPEGs, three HEICs and eight RAWs including DNG. All names and indices matched through BATCH_COMPLETE. Individual edits and exports across all 16 remain untested. |

## Protection, installation and open issues

- The first cold-start case recorded one activation of about 0.18 seconds before focus returned. Six final-build panel calls took 368–1055 ms excluding launch. Dialogs, AI module changes and sustained operation remain possible interruptions.
- Backed up before testing. After normal exit verified two preference files, original trust, 491 protected files, test inputs and existing outputs. The ski copy matched its source. No write tests on the everyday catalog.
- All 72 automated checks passed. Verified packaged STDIO, simulated export, payload and Custom WB XMP parsing. Simulated installation, upgrade, rollback and uninstall in a temporary home with real payloads. Upgraded the current account from RC1 to receipt 0.9.30. Repeat setup skipped installation. Installed files matched. A new Codex process registered 22 tools and returned HOST_NOT_RUNNING with Lightroom closed. Final client configuration checksum matched the original.
- Partial coverage includes camera and slider combinations, crop angle and orientation, full XMP, AI accuracy across scenes, HDR displays and interrupted 16-image recovery. See coverage for omitted features. Windows untested. Clean-machine setup, distribution signing and notarization, Adobe terms, dependency licensing and public history cleanup remain open. Do not publish internal history.
