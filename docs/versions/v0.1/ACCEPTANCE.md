[Home](../../../README.md) · [简体中文](ACCEPTANCE.zh-CN.md) · [Requirements](PRODUCT.md) · [Architecture](ARCHITECTURE.md) · [Plan](PLAN.md)

[Editing guide](../v0.5/PRODUCT.md) · [Black-box acceptance](../v0.5/ACCEPTANCE.md)

# ReadyPhoto v0.1 black-box acceptance

**RC 1** BB-15 passed. Installation partially verified. Reinstalled after removing the payload and receipt on the current account. No pristine macOS test, power loss during a write or batch recovery after a Lightroom crash. See [evidence](FEASIBILITY.md).

**The original 11 groups passed on the listed isolated macOS fixtures. Windows untested.** [Feasibility](FEASIBILITY.md) records builds, environment, reproduction and evidence. The matrix measures full v0.1 requirements. Lab results count only for the corresponding subcases.

[Open-source review](OPEN_SOURCE.md) · Source preparation partially passed. Clean offline build and 33 automated tests passed. Verify history isolation, Adobe authorization, privacy and user terms, independent reproduction and installer licenses separately. No new host tests.

**Beta 5 · BB-12 partially verified.** 41 automated tests passed. Cold launch, import, selection, cancellation, master reuse, background and minimized editing, previews and collision-safe export passed on the host fixture. The full matrix and release review remain open.

2026-12-28 automated follow-up. During synthetic JPEG delivery, revoke access, replace the source or switch to an identically named byte-for-byte copy in another project. All three cases stopped before publication. Neither folder received an output or batch directory. Live Lightroom catalog switching remains untested in this flow.

## Beta 6 · Local macOS candidate scope

43 automated tests passed. BB-13 and BB-14 passed on the specified fixtures. Mid-batch expiry, offline or cancel cases, additional orientations, complex preexisting masks and Windows await host tests. Remaining BB-12 cases and distribution review stay open.

## Setup

Create isolated catalogs on macOS and Windows. Prepare an SDR JPEG with orientation and capture metadata, a different file with the same name, a virtual copy with local edits, an HDR sample, an offline original and an unwritable output folder. Record source hashes and original settings. Initiate tests from the client and verify independently in Lightroom and exported files.

| Test | Requirement | Action and expected outcome | macOS | Windows |
|---|---|---|---|---|
| BB-01 | RP-01 | Check closed host, disabled plug-in, incompatible version and a working connection. Probes report accurately without launching the host | Passed on fixture | Untested |
| BB-02 | RP-02 | Select among same-name files and copies, then change selection or catalog. Identify the correct version and block stale writes | Passed on fixture | Untested |
| BB-03 | RP-03 | Derive a copy from a masked version. Inspect inheritance, lineage, original hash, source history and masks | Passed on fixture | Untested |
| BB-04 | RP-04 | Add 0.3 EV to +0.2 EV. Verify +0.5 EV with other settings intact. Reject a whole request containing invalid or out-of-range fields | Passed on fixture | Untested |
| BB-05 | RP-05 | Render after two successive edits. Verify matching versions, consistent orientation and no stale cache hits | Passed on fixture | Untested |
| BB-06 | RP-06 | Export twice with an existing file. Decode, verify size, orientation, sRGB, capture time and known offset. Verify old file hash | Passed on fixture | Untested |
| BB-07A / BB-07B | RP-07 | Interrupt acknowledgements after copy and Develop in M2, then after export in M3. Same-ID retries return known or uncertain outcomes without duplication | Passed on fixture | Untested |
| BB-08 | RP-08 | Disable image returns. Test path escape, link redirection, expired identities and unknown commands. Check denials, responses and sanitized logs | Passed on fixture | Untested |
| BB-09 | RP-09 | Read, edit and render in foreground, background, minimized and modal states. Record blocking or focus changes. Stop when interaction is needed | Passed on fixture | Untested |
| BB-10 | RP-06, RP-08 | Use HDR, offline, unwritable and corrupted cases. Report specific failures without fake HDR, empty or partial deliveries | Passed on fixture | Untested |
| BB-11 | RP-04, RP-07, RP-09 | Edit manually between client read and write, then issue concurrent writes. Reject conflicts and preserve user edits | Passed on fixture | Untested |
| BB-12 | RP-10, RP-02, RP-06, RP-08 | Try cold and warm launch. Repeat missing and cataloged same-name JPEGs in distinct folders. Cancel without import. Abort on catalog or file change. Automatically select the exact master and export its copy to the project. Verify source and previous output hashes | Core path passed, edges partial | Untested |
| BB-13 | RP-11, RP-07 | Approve three once, edit minimized, reject stale advances and cross-file writes, check each export | Passed on fixture | Untested |
| BB-14 | RP-12, RP-03 | Read, render and update three gradient types. Reject master and inherited group writes | Passed on fixture | Untested |
| BB-15 | RP-11, RP-07, RP-12 | Approve eight once, kill MCP after export four, reconnect, replay the request and verify eight outputs | RC 1 fixture passed | Untested |
| BB-16 | RP-11, RP-07 | Connect the packaged server. Cancel leaves the window visible. Approval minimizes it. Restore manually and advance without another minimization | RC 2 fixture passed | Untested |
| BB-17 | RP-13, RP-11, RP-07 | Reopen and batch process without repeat consent after restart. Check escapes, replacement, revocation and cold launch focus separately | Fixture passed, no OS reboot | Untested |

## 0.1.0-beta.4 · macOS

Only the icon and version identifiers changed. Functional coverage carries over from Beta 3. Icon display depends on the client.

## 0.1.0-beta.3 · 2026-12-27 · macOS

- BB-03/04/08/11, Lightroom Classic 16.0.0. The isolated catalog went from 55 to 56 to 56 versions. Develop digests, edit counts and last edit times matched for all 55 prior versions. The single new derivative retained four mask groups as exposure moved from +0.23 to +0.34 to +0.23 EV. Both resumption after idle expiry and resumption after upgrade and restart retained the same ID. Stale revisions failed. Preview and delivery passed with refreshed revisions. An unregistered source could not be exported.
- Automated tests passed 33/33. See [timing methodology](FEASIBILITY.md). In-place upgrade and runtime verification passed. A fresh Codex process discovered eight tools. Installed MCP metadata included a decodable icon. Display depends on the client. Preferences, daily catalog, presets and samples matched baselines. Windows untested. Unreleased.

## 0.1.0-beta.2 · 2026-12-27 · macOS

See [verification](FEASIBILITY.md) for setup and reproduction. The matrix combines M0 through Beta 2. Earlier sections preserve findings for those versions.

- Removal accepts recognized top-level Finder metadata. An extra test file still blocked removal. Uninstall and reinstall passed.
- BB-03 Derived versions with three gradient groups plus a subject, sky or background AI mask. Only global exposure differed after adjustment. All four mask digests matched each source. Develop digests, edit counts and last edit times matched for the original 39 versions. Four of five imports gained a `FilterList` field after import, including untouched controls, with no edit count change. Subsequent stable baselines matched. Arbitrary masks and complete history stacks remain untested.
- BB-08 With images disabled, preview, unknown tools and path arguments were denied. A linked output returned `OUTPUT_UNAVAILABLE`. A separate expired grant returned `EXPIRED`. Inspected responses and export receipts contained no full local paths or images. The test server emitted zero stderr bytes.
- BB-10 A gain-map JPEG and an ISO marker alone triggered `UNSUPPORTED_HDR`. Removing approximately 20% of a JPEG produced `INVALID_SOURCE` on selection and export with no new delivery. See Beta 1 for offline and unwritable cases. The pass covers safe SDR rejection on these inputs. HDR delivery remains unavailable.
- Export regression covered an isolated ski photo, progressive, grayscale, EXIF rotation and an independent SDR chart. Missing EXIF originally caused verification failures. After repair, progressive and grayscale exports passed native rendering, decoding and hash checks at 900 × 1200 and 750 × 1000. Rotated output measured 1067 × 800. Photo variants share one original.
- Abrupt idle host exit produced `HOST_NOT_RUNNING`. After manual lock isolation and restart, status was `PLUGIN_DISCONNECTED`. All 54 records matched. Reauthorization rejected the prior revision and export of the former working copy. Isolated Codex called eight tools. The final count was 55 with the prior 54 unchanged. Preferences, daily catalog, presets and inputs matched after normal exit.
- Limits include mid-write host crashes, unattended lock recovery, other cameras, clean systems and public downloads. The planned first GitHub release prioritizes source. Licensing, history and independent reproduction remain open.

## 0.1.0-beta.1 · 2026-12-26 · macOS

[Reproduction](FEASIBILITY.md) covers runtime `893d2c7` and regression scripts `800e882`. Ratings combine isolated fixture evidence across runs. Windows remains untested. Codex app-server exercised all eight installed tools. Fault injection used the same source revision with the real host.

- BB-01/02 The older executable reported `VERSION_MISMATCH` with the Beta plug-in. Switching between isolated catalogs restarted Lightroom and revoked access. Returning required a new grant. The prior copy rejected edits.
- BB-03 Audited 37 → 38 → reopened 38 → 39 versions. Develop digests, edit counts and last edit times matched for all 37 existing versions. Both new copies retained three mask groups. Arbitrary mask types and full history stacks remain open.
- BB-07 Terminated the child after publishing a same-name JPEG and before recording its receipt. Old and new hashes held. Both query and same-ID replay returned `UNKNOWN`. Communication recovered after expiry. Residual render files were moved into isolation for manual review. No machine power loss was simulated.
- BB-09 Selection, creation, two edits, two previews and delivery ran minimized in the background. All 13 window samples showed minimized and inactive. Reading and rendering succeeded with the native export dialog still open. Coverage is limited to sampled times and tested dialogs.
- BB-10 Offline source, replaced bytes after authorization, read-only output and gain map returned `SOURCE_OFFLINE`, `SOURCE_CHANGED`, `OUTPUT_UNAVAILABLE` and `UNSUPPORTED_HDR` respectively. Already damaged JPEGs and incomplete MPF hints had automated coverage only.
- BB-11 Racing edits returned one `APPLIED` and one `BUSY`, followed by `STALE_REVISION` on retry. Separately, native Auto Settings changed a fresh copy. The stale write was rejected and readback matched the manual change.
- Installer lifecycle passed. Installed repackaged Alpha 0.1.14 in the user domain, upgraded to Beta 0.1.15, rolled back to 0.1.14, upgraded again and removed. Extra files blocked removal. A separate fresh Beta install and removal also passed. Installation tree and package receipt were gone. Two exports and 37 operation records retained their hashes.
- Both preference files matched original bytes and timestamps. Live preferences, 141 daily catalog files, 39 Lightroom files, one Camera Raw file and source fixtures matched baseline checks.

**M4 coverage remains partial.** BB-03, 08 and 10 need broader fixtures, log and permission checks. Host crashes, damaged input and additional HDR encodings need retesting. This Mac has developer tools. A clean machine without them, graphical installer interaction, distribution signing, notarization and licensing remain open. Unreleased.

## 0.1.0-alpha.1 · 2026-12-26 · macOS

See [feasibility](FEASIBILITY.md) for setup and reproduction. Ratings combine M0 and current fixture evidence. Windows remains untested until after the first macOS release.

- BB-01/02/08 Single selection worked. Multiple selection, a same-name different source, master writes and edits under a read grant were denied. Ending the grant reported a disconnected plug-in. A closed host returned a separate status. Version mismatch was simulated only.
- BB-03 Reopening showed 37 versions. All 32 previous Develop digests, edit counts and last edit times matched. Compared with immediate sources, four new copies differed only in exposure and one only in contrast. Three gradient digests matched across the masked branch.
- A negative test mistook a new writable copy for an old version and changed exposure from +0.50 to +0.20 EV. Restoration by ID recovered its Develop digest, leaving two extra history entries on that test copy. The script now checks the working copy flag and probes write denial only on a master.
- BB-04/05/06 Derived from a masked version, set exposure to +0.20 EV and contrast to 12, then added 0.30 EV alone and read back +0.50 EV. Preview hashes and revisions matched. Stale previews were denied. Seven sRGB JPEGs decoded at 4110 × 5480 with orientation 1 and matching capture time, offset, subseconds, make, model, ISO, aperture, shutter speed and focal length. The existing file hash survived name collisions. Passes apply only to this fixture.
- BB-07/09 Same-ID replay after client restart did not duplicate work. Reads, edits on a test copy and delivery succeeded with the host export dialog open. Runs completed after hide or minimize commands without continuous focus monitoring.

M4 remains partial. Release gates include live catalog switching, crash and file recovery, window states, concurrent manual edits, ambiguous HDR, offline, corrupt and permission failures, clean installation and rollback, distribution signing and license review.

## Historical M0 evidence

- Record case, date, OS and architecture, app and plug-in versions, client, commit, fixture properties, expected and observed outcomes, sanitized evidence location, status and retester. Status options are untested, passed, partial, failed or blocked.
- All eleven groups partially passed on macOS. All eleven remain untested on Windows. No full passes. M0.10 revision `e9de8ff`, M0.9 revision `05a2e67`, M0.8 revision `3b2f468`, M0.7 revision `cbb112c`, M0.6 revision `71d0363`, M0.5 revision `05a1098`, tested 2026-12-26.
- M0.11 (`c857c7e`) adds packaging evidence for BB-01 and BB-06. The extracted Mac executable passed default read-only discovery and simulated export. MSI checks covered architecture, version and contents only. Both platforms still need clean machines without developer tools for install, restart, plug-in loading, Codex calls, native rendering, upgrade, rollback, uninstall and preference retention. Ratings unchanged.
- BB-01 passed 1,000 consecutive calls, 30 client and server restarts and 10 manual probe restarts after plug-in disable and enable cycles. A closed host and disabled plug-in share one offline result. Live version mismatch remains untested. BB-08 covers expiry, invalid authentication, oversized messages and replay. BB-09 covers status only with minimization, hiding and two dialogs. See [host evidence](FEASIBILITY.md).
- BB-02 covers no selection, multiple selection, same-name masters, sibling virtual copies and reopening. Retargeted and stale writes were rejected. Mid-read selection changes were simulated only. Live catalog switching remains untested.
- BB-03 derived from a master and an adjusted copy. Verified immediate source, master and inheritance. All four prior Develop tables, edit counts and last edit times were unchanged. JPEG bytes matched after reopening with automatic XMP off and with it on in a clone. M0.8 derived copies from one and three mask groups. After reopening, a radial exposure change on a new derivative preserved its source and every other mask field. See [regional readback](FEASIBILITY.md). Arbitrary masks and full history stacks remain unverified.
- M0.9 supplements BB-03 and BB-05. Only local exposure changed on a derivative of an existing subject mask. All three AI types survived reopening and old copies rejected writes. Subject and sky passed on the highlight-controlled sample. The background center changed by −3.33 against an absolute tolerance below 1. **Background regional check failed.** See the [host record](FEASIBILITY.md). The old background control included snow between the legs. Separate controls passed on this sample. Inspect edges per image.
- BB-10 passed the macOS stdio rejection check with an actual gain-map JPEG and a separate native rendering check. Offline, unwritable and corrupt source scenarios still need full host tests.
- BB-04 verified +0.20 → +0.50 EV, the six controls and atomic rejection of invalid or out-of-range inputs through the SDK. Independently checked the six native slider values. Limited to selected JPG fixtures. Production difference reports remain pending.
- BB-05 decoded ten consistent 768 × 1024 previews across two runs. Darkening, brightening and restoration matched expectations. Six stale and two wrong-target requests returned no image. One SDR fixture only. Mid-render changes were simulated.
- BB-06 produced four full-size JPEGs across two runs. Size, orientation, sRGB identification and nine EXIF fields matched. Prior file digests stayed unchanged. One uncropped lab sample and a fixed root only.
- BB-07A discarded client replies after creation and exposure adjustment. Fresh processes retried the same IDs without duplicate effects. Plug-in to server reply loss was simulated only. BB-07B discarded the export reply at the client transport. A fresh process recovered the receipt without duplicate delivery. A crash between publication and receipt persistence remains untested.
- BB-11 an external Develop controller change survived a stale request. Only one concurrent client succeeded. Edit sessions end on detecting departure from Library. Manual interaction timing remains partially covered.
- Release blockers include implementation, independent platform tests and SDK distribution review. Any original mutation, wrong target, unauthorized disclosure or silent overwrite blocks release.
- Record remaining gaps, support boundaries, fix versions and retest decisions here. Report automated checks, installed application tests, file verification and visual judgment separately.
