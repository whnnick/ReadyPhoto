[Home](../../../README.md) · [简体中文](PLAN.zh-CN.md) · [Requirements](PRODUCT.md) · [Architecture](ARCHITECTURE.md) · [Acceptance](ACCEPTANCE.md)

[1.0 local use and privacy](../v1.0/LOCAL.md) · [1.0 acceptance and release gates](../v1.0/LOCAL-ACCEPTANCE.md)

[RC3 native Develop and preset exchange](../v1.0/RC3.md) · [RC3 black-box checks](../v1.0/RC3-ACCEPTANCE.md)

[RC2 Develop coverage and usage](../v1.0/RC2.md) · [RC2 black-box checks](../v1.0/RC2-ACCEPTANCE.md)

[macOS 1.0 release candidate](../v1.0/PRODUCT.md) · [Black-box checks and release blockers](../v1.0/ACCEPTANCE.md)

[Camera checks and XMP preflight](../v0.9.3/PRODUCT.md) · [Current acceptance and release gaps](../v0.9.3/ACCEPTANCE.md)

[Formats, XMP and quality](../v0.9.2/PRODUCT.md) · [Current acceptance](../v0.9.2/ACCEPTANCE.md)

[Editing workflow](../v0.9.1/PRODUCT.md) · [Current acceptance](../v0.9.1/ACCEPTANCE.md)

[Maintenance](../v0.9/RELEASE.md) · [Current acceptance](../v0.9/ACCEPTANCE.md)

[Editing guide](../v0.5/PRODUCT.md) · [Black-box acceptance](../v0.5/ACCEPTANCE.md)

# ReadyPhoto delivery plan · v0.1 to v1.0

**macOS 0.1.0-rc.3** Feature freeze. See BB-15 for eight photos and between-file recovery and BB-16 for automatic minimization. See BB-17 for persistent trust. Independent clean-system testing and permissions and distribution reviews remain release gates.

Progress on the M0.1–M0.11 experiments is tracked in [M0 feasibility](FEASIBILITY.md). Milestones follow dependencies. Estimate delivery after the first connectivity and SDK experiments.

M0.4 tests the read-only part of RP-02. Reject filmstrip fallback and implicit most-selected targeting. Distinguish same-name masters and two virtual copies, then recheck identities and six Develop values after reopening the same catalog.

M0.5 tests derivation from a master or adjusted copy, absolute values for six controls, post-transaction readback, source protection and retries in the lab. Existing versions must remain untouched. Check file hashes, prior settings and reopened results with automatic XMP off and on. Production tools, masked inheritance and dual-platform acceptance remain later milestones.

M0.6 exercises RP-05 in isolation. Request native previews by revision, darken, brighten and restore. Decode on the client and verify orientation, pixel changes and stale revision rejection. Delivery, abnormal cleanup and platform acceptance remain in M3.

M0.7 tests the isolated RP-06 and RP-07 export path. Verify native dimensions, capture metadata and collision handling on an adjusted copy. Drop the client reply and retry in a fresh process. Crops, configurable authorized roots, abnormal cleanup and two-platform acceptance remain in M3.

M0.8 tests masked inheritance and protection for RP-03. Create, inspect, edit by ID and render three fixed structures. Derive again after reopening and compare every field. General editing, the 19-group case, other combination operators and general AI creation remain in v0.2.

M0.9 tests AI creation, edits by ID, reopening and preservation separately. Measure parameter integrity and regional pixels per selection type. The old background control included snow between the legs. Separate controls passed on this sample. Inspect edges per image. Object, people and landscape interactions and multiple AI groups remain open.

M0.10 verified HDR Develop, previews, full-size export and explicit SDR fallback for a gain-map JPEG in a separate test plug-in. Standard MCP experiments remain SDR-only and reject detected gain-map sources with `UNSUPPORTED_HDR`. Camera originals, additional formats and display validation remain in v0.5.

M0.11 produced local macOS arm64 PKG and Windows x64 MSI prototypes. The extracted Mac executable ran without system Node.js. Keep its image libraries alongside it. Windows was cross-built and inspected only. Neither package was installed or released.

**0.1.0-beta.4 · local macOS Beta**. Codex called all eight tools against an isolated Lightroom Classic 16.0 catalog on Apple Silicon. Use online, uncropped SDR JPEGs only. Unreleased.

Keep v0.1 SDR-only. In M3 test refusal for ambiguous HDR inputs and prevent silent conversion. In v0.5 probe the HDR export option per host version and verify both the gain map and expanded highlights before reporting success.

**0.1.0-beta.5 · M5 development build.** BB-12 passed the isolated single-photo path. Filters, duplicate names across paths, mid-operation changes and both XMP settings need wider host testing.

## Platform order

Ship macOS first. Retain shared code and defer Windows-specific development and installed-host testing until after the first macOS release. The table retains full cross-platform targets. Track macOS independently against the [M4 checklist](ACCEPTANCE.md).

## v0.1 milestones

| Stage | Depends on | Work and tests | Exit criteria |
|---|---|---|---|
| M0 Contracts and risks | Documentation | Prepare isolated catalogs, samples and copies. Write contract tests for connection failure, wrong catalog, stale revision and invalid paths. Probe local authentication, SDK readback and plug-in lifecycle | Both platforms have capability and permission records. Read-only experiments until trust is verified. Record AI, HDR and background gaps |
| M1 Read-only connection | M0 | TypeScript server, Lua plug-in, status, selection and settings. Test same-name originals, virtual copies and reconnection | Codex identifies exact target and revision on both platforms. Pass BB-01 and BB-02 |
| M2 Safe edits | M1 | Copy creation, basic tone, differences and operation status. Simulate timeout, duplicate delivery, manual edits and concurrent clients | Original and source intact. Retries cause no duplicates. Pass BB-03, BB-04 and BB-07A |
| M3 Preview and delivery | M2 | Native renders, isolated caches, staging, collision handling and metadata validation. Exercise denied writes, duplicate names, disabled image returns and offline files | Selection through decodable output on both platforms. Pass BB-05, BB-06, BB-07B, BB-08 and BB-10 |
| M4 Experience and acceptance | M3 | Background, minimized and modal behavior, diagnostics, cleanup and user guide. Measure actual latency and document limitations | Complete BB-09, BB-11 and full v0.1 regression. State publishable scope per platform |
| M5 Single project photo (required for first release) | M4 | Explicit launch, lookup, import if missing, automatic selection and project delivery. Keep manual selection available | Pass RP-10 and BB-12 on an isolated host before release |
| M6 First release candidate scope | M5 | Ordered lists of 2–8 and positioned gradients. Folder discovery, checkpoint recovery and AI creation remain separate | BB-13 and BB-14. Retain pending BB-12 cases and recheck licensing and distribution before publication |

The original 11 macOS groups passed within the documented fixtures. Plan a source-first GitHub release without requiring an Apple developer account. Review SDK and dependency licensing, trademarks, full Git history and clean-environment reproducibility first. Separately test downloaded packages without developer tools and label unsigned, unnotarized builds. Keep delivery local pending release approval.

## Later versions

| Version | Focus | Representative check |
|---|---|---|
| v0.2 | Named versions, masks, curves, HSL and presets | Change one of 19 masks on an authorized fixture. Compare other settings and output. Assess AI creation separately |
| v0.3 | Color sampling, synchronized comparisons, clipping | Compare up to three versions. Map differing orientations and crops or reject invalid comparisons |
| v0.4 | Folder import, filtering, batches and collections | Group mixed lighting, try representative frames, pause, restart and resume without duplicate imports or overwrites |
| v0.5 | HDR | Verify gain-map and SDR inputs, decoding, fallback and target display independently |
| v0.6 | Command-line lifecycle | Test setup, doctor, update, uninstall, Codex registration, repeated setup, rollback and preserved preferences |
| v0.9 | Packages and runtime | Verify PKG and MSI installation, signatures, upgrade and removal on clean systems without development tools |
| v1.0 | Stable distribution | Run core scenarios on both platforms. Publish scope, limitations, rollback instructions and bilingual release notes |

## Open-source preparation

1. Use independent branding. Review [Adobe trademark guidance](https://www.adobe.com/cc-shared/assets/pdf/legal/documents/adobe-trademark-guidelines.pdf), actual SDK terms and dependencies. MIT applies only to original code we can license. See [Open-source review](OPEN_SOURCE.md) for release blockers.
2. Exclude personal media, real catalogs, private presets, accounts, absolute paths, logs, internal collaboration files, third-party SDK bundles and unlicensed examples. Publish only redistributable fixtures and sanitized evidence.
3. Update bilingual documentation, changelogs and [versioned acceptance](ACCEPTANCE.md) for each release. Review the working tree, visible branches, full history and release artifacts before publication.
4. Work remains local. Public repositories, uploads and releases require separate explicit authorization.
