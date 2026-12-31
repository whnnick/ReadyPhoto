[Home](../../../README.md) · [简体中文](FEASIBILITY.zh-CN.md) · [Plan](PLAN.md) · [Acceptance](ACCEPTANCE.md)

# ReadyPhoto 0.1.0-rc.3 feasibility

## RC 3 · BB-17

47 automated tests include folder and catalog replacement, symlinks, stale grants after revocation and scope rotation. Use an isolated catalog, one real photo copy, seven synthetic images and backups of both preferences. Authorize the test folder locally using the packaged server and matching plug-in. Reuse the same grant in an ephemeral Codex cold start and verify `PROJECT_READY` and selection. Run `tests/host-batch.mjs trusted-batch`. No confirmation was needed for eight copies, 24 previews, eight native-size JPEGs or the disconnect and receipt replay after file four. No Lightroom activation during that batch. Source hashes matched.

Early hidden launches could stall before plug-in initialization. One host startup crashed in the system network stack, cause unresolved. Hidden launch was dropped. Initialize at startup and let the cold launch helper attempt one activation after matching the window document path. Recheck focus before attempting to return. If the window does not match, Accessibility is unavailable or a system prompt blocks startup, inspect Library before retrying. No full OS reboot, other system or exhaustive dialog coverage.

Two Codex cold launches with the final user package 0.1.23 reused one grant. Activation lasted about 176 and 168 ms, with focus returned and the window minimized. Warm selection required no further prompt. Library revocation removed trust, session and pending request. Both preference files were restored byte for byte and 491 protected files matched. After installation, payload, persistent identity and 12 tools in a fresh Codex session were checked.

## RC 2 · Background window

Installer 0.1.22 adds a Swift helper requiring swiftc on the build host. The connected server observes session changes and deduplicates scopes. With existing macOS Accessibility access it checks the Lightroom Classic process, catalog title and standard window type, then sets the minimized attribute without activation. A standalone process without a connected client did not minimize the window.

44 automated tests passed. In the isolated catalog, cancellation left the window visible. Approval of eight files with a connected server minimized the window. A second invocation left it minimized.

An ephemeral Codex session loaded the candidate package. Approval minimized the catalog, and restoring it manually kept it open through the second selection. The eight-file regression logged no host activation and ended minimized. Installed payload matched and a new session listed 12 tools.

## RC 1 · BB-15

With an isolated catalog and both preference files backed up, run `tests/host-batch.mjs open-full`, approve the list, minimize Library and run `run-full`. One Lightroom Classic 16.0 approval covered one real photo copy and seven synthetic JPEGs. Eight copies, three gradient types and 24 previews succeeded. After export four, kill only the test MCP process. Reconnect, verify copy, revision and index, then repeat the original export ID. The replay returned the same digest. Seven stale advances and seven cross-photo writes were rejected. Eight native-size outputs, no extras. All input hashes held, master exposure and mask counts stayed zero. No host activation during processing, still minimized at completion. Both preferences restored byte for byte, 491 protected files unchanged.

43 automated tests passed. User package 0.1.21 passed payload, architecture and restricted PATH launch checks. Removed Beta 6, verified absence of destination and receipt, installed the candidate and matched its payload. Simulated export passed and fresh Codex listed 12 tools. Existing configuration remained. Pristine OS, first registration and download quarantine behavior are unverified.

## Beta 6 · 2026-12-28 · BB-13 and BB-14

- Use an isolated Proof catalog, extracted executable and matching plug-in. Back up preferences and protected files, configure isolated project and binary paths. Run [host-batch.mjs](../../../tests/host-batch.mjs) with `open`, approve in Library, minimize, then run `run` and `inherit`. The harness does not back up, switch or restore catalogs.
- The first background run finished two files and created the third copy. Floating-point addition in the harness failed exposure precision validation. Reran the full list with integer division. One approval covered a camera JPEG copy and two synthetic images. Advanced twice, rejected stale scope and cross-file settings. All three master writes were rejected. Outputs retained 4110 × 5480, 1600 × 1200 and 1600 × 1200.
- Applied radial, linear and combined groups respectively. Changed local exposure from +0.45 to −0.35 EV. Checked three preview digests, receipt replay, host group structure and coordinates. Derived another copy with an inherited combined group, rejected its ID and added a +0.55 EV radial group while preserving the combined group. No aesthetic or exhaustive orientation checks.
- No Lightroom activation events during processing. The window stayed minimized. Approval, audit and quit required interaction. After exit, both preference files matched byte-for-byte, the effective domain matched and 491 protected files and input hashes remained unchanged. Installed user package 0.1.20 and compared payloads. A new Codex session listed 12 tools and checked status without launching Lightroom. No everyday catalog edits.

## Beta 5 · RP-10 / BB-12

Clean offline install, build and 38 tests passed. Real STDIO registration checked both configuration and mode. Host doubles covered cold and warm launch branches, cancellation, repeat lookup, duplicate names, catalog changes and request or file replacement. Synthetic JPEG delivery checked project output and collision handling. The macOS arm64 0.1.19 PKG matched staging. Its executable exposed nine tools in project mode, rejected an outside path and passed simulated export.

### Isolated macOS host · 2026-12-27

- Quit normally and back up both preference files and protected file baselines. Use a disposable Proof catalog, a JPEG copy and the server and plug-in extracted from the PKG. Point `READYPHOTO_BINARY` at that executable and `READYPHOTO_PROJECT` at the isolated project. The manual [host-project.mjs](../../../tests/host-project.mjs) requires prior isolation. Run `cold`, approve in Library, then run `edit`. End the session, run `warm` and cancel, repeat `warm` and approve, run `verify`, minimize and run `minimized`. The harness does not back up, switch or restore preferences. A launch guard added afterward rejected the everyday catalog.
- Cold launch kept focus. Initially 56 versions and no project source. Confirmation added the file in place and selected the master. The first derivative brought the count to 58. Cancellation left it at 58. Reopening reused the master with all six settings unchanged. The second derivative brought the total to 59, including one master and two copies for this file.
- With another app in front and again minimized, created a copy, applied +0.30 EV, highlights −20 and shadows +12. Six values matched on readback. Before and after PNGs decoded with distinct digests. Two exports per run yielded four 4110 × 5480 JPEGs. The first remained intact and three collisions used separate batches. Original and fixture hashes matched. Compared application activation events by host PID against operation times. Neither run activated Lightroom during reads, edits, previews or exports. The minimized window stayed minimized. Consent, audit menus and quit interactions were measured separately.
- After normal exit both preference files matched byte for byte and the effective domain matched. All 491 protected files were unchanged with no additions or removals. Upgraded the user package from 0.1.18 to 0.1.19 and compared the installed payload with the tested one. A new Codex client listed nine tools and checked status without launching Lightroom. No everyday catalog edit after installation.
- Still pending for this flow on hardware are identical names across folders, filters, mid-operation catalog or source changes, cancellation before first import, both XMP auto-write settings and Windows. This does not establish behavior for every modal or background state.

## Beta 3 · 2026-12-27

Runtime `e3acfee`. Use the Beta 2 isolated setup. Run `node tests/host-idle.mjs create 18` and then `expire 18`. Only the lab plug-in shortened the idle constant from 1800 to 18 seconds. A read near the original deadline kept the session alive past it. Status polling alone allowed expiry. Reauthorize the same version and run `resume 18`. After installing 0.1.17, reopen Lightroom, reauthorize and run `resume 1800`. The installed runtime verified a real 1800-second deadline and renewals. A full 30-minute idle wait on the host was not performed. A simulated clock covered the exact boundary.

## Beta 2 · 2026-12-27

macOS 27.3 arm64, Lightroom Classic 16.0.0. Runtime `5a1ac80`, connector `f344bd6`. All 31 automated tests passed. Built, compared the expanded payload and installed 0.1.16 as below. An isolated Codex app-server exercised eight installed tools. Temporary Codex settings verified all three connector modes, cancellation and preservation of an existing entry.

In a subdirectory of the private lab use a disposable `catalog/Proof.lrcat`, a sibling output directory for `READYPHOTO_OUTPUT` and the installed executable for `READYPHOTO_BINARY`. After granting access run `node tests/host-boundaries.mjs derive`. Use `reject`, `redirect`, `hdr` and `damaged` for a former working copy, linked output, gain map and truncated source respectively. Use only disposable fixtures. The abrupt exit test terminated an idle host. The tester moved the residual lab lock after confirming process exit. The plug-in never modifies catalog locks or the database.

## Beta · 2026-12-26

macOS 27.3 arm64, Lightroom Classic 16.0.0, Codex CLI 0.162.1. Runtime `893d2c7`, removal and regression tests `800e882`. Automated tests passed 29/29. Alpha results below are historical.

1. Run `npm test` and `node scripts/package-lab.mjs --mac-only`. Set BUILD to the first output line and run `bash tests/verify-packages.sh "$BUILD" --mac-only`. Verify domain, architecture, payload, native libraries, local signatures, STDIO and simulated export. Install only `ReadyPhoto-User.pkg`.
2. Rewrap the older payload under `darwin-arm64` in a separate build directory with `bash scripts/user-pkg.sh "$ALPHA" 0.1.14`. Follow the [home page](../../../README.md). Check `pkgutil --volume "$HOME" --pkg-info local.readyphoto.beta`, tree differences and the executable after each step. Exclude the original system-wide M0 package.
3. Back up preferences and isolate fixtures as in Alpha. Load the installed plug-in. In image mode run `node tests/host-session.mjs --exercise` or equivalent copy, edit and delivery steps. Keep the same grant and isolated output directory for `node tests/host-recovery.mjs`. This terminates the source-built test child, waits 36 seconds and races writes on the new working copy. Lab only. Inspect delivered and residual temporary files, quit normally and restore preferences.

## M1–M4 · 2026-12-26

macOS 27.3 arm64, Lightroom Classic 16.0.0, Codex CLI 0.162.1. M1 `e3ba0a4`, M2 `e0e38c5`, M3 `a51a966`, M4 `8230dcc`. A clean checkout passed 27/27 tests with `npm test`. Run `node scripts/package-lab.mjs --mac-only`, then pass the output directory followed by `--mac-only` to `bash tests/verify-packages.sh`. Extracted payload, local signing, native libraries, STDIO and simulated export passed. The PKG was not installed.

Quit normally, back up preferences and use duplicate files in an isolated catalog. Follow [local setup](../../../README.md) to start and authorize. Run `node tests/host-session.mjs --deliver` only in the M0 lab, setting `READYPHOTO_OUTPUT` to a separate lab output directory and `READYPHOTO_BINARY` to the extracted executable. Separately, an isolated Codex configuration exercised all eight tools via app-server calls. Autonomous natural-language orchestration remains untested.

One packaged run took 281 ms for status, 426 ms for selection, 793 ms for copy creation, 498/437 ms for edits, 981/963 ms for previews and 1698 ms for export. Mean gray rose from 221.07 to 227.87 across two 768 × 1024 previews. These are single observations. After normal exit and restoration, both preference files, daily catalog, presets and source files matched baseline checks. See [acceptance](ACCEPTANCE.md).

## M0 experiments

By default the server exposes `get_status` and `get_selection`. M0.5 adds a lab copy experiment requiring explicit opt-in at both ends. The server never starts Lightroom, reads presets or registers clients.

## Coverage

| Stage | macOS arm64 | Windows x64 |
|---|---|---|
| M0.1 Isolation | Backed up preferences and rehearsed restoration. Used a separate empty catalog in a 0700 lab under the current user. No imports | User ACL adapter written, untested |
| M0.2 Transport | Official MCP client, stdio server and two TCP connections reached the installed plug-in. Host reported 16.0.0 | Untested |
| M0.3 Authentication and recovery | Paired connections and malformed messages tested. One-sided disconnects still incur a delay | Untested |
| M0.4 Selection and Develop readback | Same-name fixtures, virtual copies, empty and multiple selection and reopening verified | Untested |
| M0.5 Lab copy edits | Derivation from a master and an adjusted copy, six controls, source checks, retries and both automatic XMP states tested | Untested |
| M0.6 Native previews | Two runs with revision checks, decode and visual inspection | Untested |
| M0.7 Native export | Full size, capture fields, collision protection and receipt recovery tested | Untested |
| M0.8 Gradient masks | Created, read, modified, derived and reopened three fixed structures | Untested |
| M0.9 AI masks | Three types tested for read/write, inheritance and protection. Mixed control corrected below | Untested |
| M0.10 HDR | Gain-map JPEG, native Develop, previews, export and SDR fallback tested | Untested |
| M0.11 Runtime and installers | PKG extraction, standalone run and simulated export passed. No installation | EXE and MSI cross-built and extracted. No execution |

## Official SDK and host build · 2026-12-25

Downloaded the cross-platform SDK v16.0 (November 2026) from the [Adobe Developer Console](https://developer.adobe.com/console/servicesandapis/lr) under App Version 2027. The package Readme and the installed Lightroom Classic 16.0 manifest both identify build `202611041403-7ac14c66`. The host was closed during the build check.

- The 8,726,134-byte ZIP (216 entries) passed archive integrity checks. Local SHA-256 `f63a71a5158446a999943a6b7c192f9dfe829f66281a9a6d532a3b1de36f36ab` identifies this download. An independent vendor checksum was unavailable.
- Verified 17 API entries against the bundled reference. Checked the Readme, chapters 1–2 of the main guide, the controller addendum and sample copyright headers. No separately named SDK license file was found. Sample rights depend on the applicable Adobe agreement. No compiler or sample was executed.
- The local status tool needs no ReadyPhoto account. Adobe developer credentials for downloads and an OS account for test isolation serve separate purposes.

| Area | SDK 16.0 documentation | Host checkpoints |
|---|---|---|
| Transport | `LrSocket.bind` uses localhost, OS-assigned ports with port 0, separate send/receive modes and connection, message, error and close callbacks | Actual interfaces, framing, disconnects and re-enabling |
| Authentication | `LrDigest.HMAC.init` supports SHA256. The first `digest()` result is hexadecimal | Byte and digest agreement with Node.js |
| Lifecycle | `LrTasks` supports async tasks, yield-safe protected calls and sleep. `LrFunctionContext` supports cleanup | Modal dialogs, background scheduling and disable-time cleanup |
| Isolation and time | `getStandardFilePath("home")`, `child` and `activeCatalog():getPath()` support path checks. `LrDate.currentTime()` counts seconds from 2001 UTC | Catalog switches, path representation and the four-second deadline |
| Versions | `versionTable()` exposes application version and a separate `build_version`. The plug-in declares preferred SDK level 6.0 | Loading and runtime readback. Build above came from the app manifest |

## License and isolation

Reviewed the [Adobe Developer Terms](https://www.adobe.com/go/developer-terms) dated June 18, 2024. These checks do not establish authorization for a particular SDK.

- §§3.1, 4.1 and 6.17 cover developer identity, development and testing rights and regional limits. Verify specific Adobe authorization before use in restricted regions.
- §6.16 limits use of Adobe software, services and related outputs to create, train, test or improve AI systems. Use a deterministic client for host transport checks and keep host outputs out of model evaluations.
- §§4.5, 5, 6.3, 6.6 and 6.15 cover third-party terms, distribution, repackaging, open-source compatibility and end user agreements. Keep the SDK, samples and documentation outside the repository. Review licensing and distribution of original code before publication.

[Adobe file locations](https://helpx.adobe.com/lightroom-classic/desktop/kb/preference-file-and-other-file-locations.html) place preferences and default presets in the user library. An empty catalog can share those settings. Prefer a dedicated OS account. If using the current account, quit Lightroom first. Back up and verify the macOS preferences domain and Startup Preferences.agprefs, then record hashes of the original catalog and presets. Keep the original catalog closed. Quit after the test, restore both configurations and compare the hashes.

## Reproduction

1. With Node.js 24 or later, run `npm ci --ignore-scripts` and `npm test`. Tests use temporary directories without installing the plug-in. Run `RP_STRESS=1000 node --test tests/link.test.mjs` for additional probes. In PowerShell set `$env:RP_STRESS='1000'` first.
2. For host tests run `npm run prepare:lab`. After isolation, create a fresh Lightroom catalog at `.readyphoto-m0/test/ReadyPhoto-M0.lrcat` under the home directory. Never move, link or rename a production catalog. Status checks need no images.
3. Verify the test catalog path and load `plugin/ReadyPhoto.lrplugin` manually and start the ten-minute probe from the Library plug-in menu. A catalog path mismatch stops it. Launch `node dist/main.js` directly from the project root through a client and call `get_status` with an empty object. Keep package manager banners off stdout.
4. Run `node tests/host.mjs` from the project root, optionally setting `RP_STRESS=1000`. Close competing clients and start the stress run early in the ten-minute window. Compare host and plug-in versions. Check loopback-only listeners, newline framing, disable and re-enable, restart, catalog switches, focus changes and modal dialogs before advancing.

## Trust boundary and recovery

Each probe exclusively publishes a random four-second session in the private lab. The plug-in authenticates the dynamic port pair using HMAC-SHA256. The server connects both channels after validating discovery. It verifies the greeting before sending an authenticated random challenge. The plug-in accepts one request, rechecks the catalog and signs the status, selection or lab edit result. Authentication covers operation, protocol, request ID, expiry and ports. Traffic is unencrypted. Processes with full access as the same user are outside the trust boundary. A local filesystem with hard links is required.

`CONNECTED` covers this probe only. `DISCONNECTED` means no timely connection and cannot distinguish a closed host from an unavailable plug-in. `REJECTED` covers handshake, connection and response failures. `LAB_UNAVAILABLE` indicates an inaccessible or unsafe lab. `BUSY` indicates a prior request. Normal exit cleans up the session. The next call uses a new handshake. After forced termination or `CLEANUP_FAILED`, verify all servers have stopped and the session has expired before inspecting leftover request, .pending and .ports files. Never clear the test directory or take over a live session.

## Evidence and gaps

2026-12-25, macOS 27.3, Node.js 26.13.1. Five test groups cover permissions, links, concurrency, timeout, wrong catalog, expiry, replay, tampering, fragmentation, oversized frames, disconnect and recovery. Path, revision and command fields are rejected outright. Photo revision checks remain future work. The first stress run exposed a race reading incomplete requests. Publishing complete requests exclusively fixed it.

Code revision `62faf2d`. All 1,000 additional simulated probes passed after the fix, with about 97 seconds for the run. A separate 30 client shutdowns and restarts during discovery left no session files after each close.

0.1.0-m0.3.1 adds a menu-entry regression test. All six groups passed, including 96 possible internal split points of the 97-byte authentication frame. A further 1,000 simulated probes passed in about 96 seconds. A separate temporary Lua 5.1 environment (Lupa 2.9) loaded Info, Start and Protocol with mock host callbacks, loopback TCP and the official MCP client. Fragmented requests failed before the fix. Afterward five full requests, stripped LF and split delivery succeeded. A wrong catalog opened no listeners. Catalog switches and duplicates were rejected. No session files remained. Neither environment invoked the Adobe host.

## Installed host on macOS · 2026-12-25 to 26

Revision `a211f0f`, 0.1.0-m0.3.2, plug-in manifest 0.1.0.5. macOS 27.3 arm64, Lightroom Classic 16.0, Node.js 26.13.1. The official MCP TypeScript client started the local stdio server. Six automated groups and 1,000 additional simulated probes passed. The following results cover the installed host separately.

- BB-01: LrSocket, LrDigest and asynchronous tasks returned 16.0.0. Both listeners used IPv4 loopback. The first run was stopped manually after 859 consecutive successes and excluded from the full stress run.
- On December 26, a fresh `RP_STRESS=1000 node tests/host.mjs` run passed 1,000/1,000 sequential calls in 379.43 seconds. Median latency was 378 ms, P95 403 ms and maximum 460 ms. Each of 30 fresh client and server pairs passed a status call and left no session files after exit.
- A disabled plug-in returned `DISCONNECTED`. Each of ten disable, enable and manual probe restart cycles passed a subsequent MCP status call. After quitting Lightroom the probe returned `DISCONNECTED` without launching it.
- A fresh baseline was taken after closing the regular catalog normally. Both preference files were restored byte for byte with original modification times and the live preference domain matched the backup. Contents, file IDs, sizes and modification times matched for 141 catalog files, 39 Lightroom settings and preset files and one Camera Raw settings file. Console logs and Finder metadata were excluded.
- BB-08: Expired requests published no ports. Invalid authentication and oversized messages returned no status. A fragmented request succeeded and a replay produced only one status in total. Disconnecting both channels before sending a command allowed the next request to reconnect.
- BB-09: Status calls succeeded in the foreground and with the window minimized or the app hidden. The bridge also returned status with the Plug-in Manager and quit confirmation open in separate checks. These empty-catalog checks establish no background editing or rendering capability.
- Known limit: Connecting only the response channel and then disconnecting can leave the other listener waiting about 10 seconds. Three discovery attempts of three seconds each timed out before the fourth succeeded. Opening both channels after signed discovery reduces exposure. A one-sided interruption may still require a delayed retry.

Windows permissions and host behavior, Codex registration, live catalog switching and SDK distribution review remain open. Production writes and distribution remain blocked.

## M0.4 selection checks · 2026-12-26

Revision `894716c`, plug-in manifest 0.1.0.6. Same macOS environment and official MCP client over stdio as above. Build and seven automated groups passed. SDK 16.0 LrCatalog documents filmstrip fallback for `getTargetPhotos()` when nothing is selected. The plug-in checks `getTargetPhoto()` first. LrPhoto marks `getDevelopSettings()` experimental. Missing required numbers produce `UNAVAILABLE`.

1. Place independent copies of one JPEG at `a/sample.jpg` and `b/sample.jpg` beside the isolated catalog. Import only those copies. Create two virtual copies of a. An external lab helper prepared the fixtures. Run `node tests/host.mjs selection` for each selection. Neither MCP tool accepts paths or IDs.
2. Both the empty catalog and a populated filmstrip with no selection returned `NO_SELECTION`. The server initially rejected underscores. An end-to-end regression covers the fix. Selecting both masters returned only `MULTIPLE` and count 2. All four objects had distinct `photoId` values. Both virtual copies identified a as their `masterId`. All four IDs matched after reopening this catalog.
3. Only the second virtual copy received reference settings. Exposure +0.35, contrast +11, highlights −23, shadows +34, whites +7, blacks −9. All 50 reads with `RP_STRESS=50 node tests/host.mjs selection` matched. Median 375 ms, P95 381 ms, maximum 404 ms. The master and first copy still returned six zeros.
4. Both preference files and the live domain were restored. All 181 protected files matched baseline. The original digest and both fixture byte comparisons passed. Images, helper and backups remained outside the repository.

In M0.4 only authenticated requests trigger reads. An unrecognized single source returns `OUTSIDE_LAB`. A changed selection at the final check returns `SELECTION_CHANGED`. Both cases were simulated only. IDs are catalog-local and carry no edit revision or write authorization. M0.4 did not test transient switches back to the same object, cross-catalog identity or concurrent adjustments.

## M0.5 isolated copy edits · 2026-12-26

Revision `05a1098`, plug-in manifest 0.1.0.7. macOS 27.3 arm64, Lightroom Classic 16.0, Node.js 26.13.1 and the official MCP TypeScript client over stdio. No persistent Codex registration. Counts cover the trials across this stage, including retests after fixes.

### Reproduction and safeguards

1. Follow the preference backup and isolation steps above. Prepare the two same-name JPEGs and two virtual copies from M0.4. Only `a/sample.jpg` beside the lab catalog may be used for derivation. Keep `b/sample.jpg` as a control. Use independent regular files without links. The experiment covers host 16.0.0, JPG, process version 15.4, `HDREditMode=0` and no `MaskGroupBasedCorrections`. These checks cannot identify every HDR file or local adjustment.
2. Close competing test sessions. Select only the M0.4 virtual copy with the six reference values. From Library's plug-in menu choose `ReadyPhoto: allow lab copy edits for 10 minutes`. An active read-only probe cannot be promoted. Run `node tests/host-edit.mjs --create-lab-copy`. It starts `node dist/main.js --lab-write` and actually creates, selects and adjusts a new virtual copy. Each run generates fresh IDs. Reconcile uncertain results manually before another run.
3. For manual calls, confirm `get_status` lists both write tools. Get `photoId` and `revision` from `get_selection`. Both tools require `operation_id` (32 random lowercase hex digits), `photo_id` (decimal string) and `expected_revision`. After `create_virtual_copy`, use the new ID and revision with `apply_develop_settings` and a fresh operation ID. Include a nonempty `settings` object with absolute values. Use −5 to +5 EV in 0.01 steps for `exposure`. The remaining keys `contrast`, `highlights`, `shadows`, `whites` and `blacks` take integers from −100 to +100.
4. Successful replies include `CREATED` or `APPLIED`, operation ID, immediate `sourcePhotoId`, `masterId`, working ID, revision and six observed values. Cross-check with `get_selection`. After quitting, restore preferences and verify original hashes, the regular catalog and presets.

### Receipts and limits

- SDK 16.0 `catalog:createVirtualCopies` acts on the current selection and selects the new copy. Recheck a single target before creation. Verify the previous copy set, returned object, inherited settings and source afterward. Only verified new copies receive write access.
- Use the non-AI mode of `photo:applyDevelopSettings` with only the requested fields. Recheck the revision and originals inside `withWriteAccessDo`, then read the complete SDK settings table after the gate closes. Unexpected differences produce `VERIFY_FAILED` and end write access to that copy without attempting to undo user actions.
- Private `operation-<id>.m05` files store a request digest and verified receipt. Matching retries return the recorded result with `replayed: true`, which may differ from current state. Changed arguments yield `OPERATION_CONFLICT`. Missing or unverifiable replies after dispatch return `UNKNOWN`. Preserve the record and inspect Lightroom before issuing another operation. Deduplication does not survive deleted records or moving to another machine.
- Native Develop controls can lead catalog readback. An edit session ends when it detects leaving Library. After returning, reauthorize, confirm synchronization and read again. Previous working copies can only serve as sources. Polling may miss brief switches. A race remains between the last check and the SDK call. Avoid concurrent manual edits.

### Results

- A fresh offline install from the lockfile, build and 12 automated groups passed. An additional 1,000 simulated status probes passed. Coverage includes all 274 internal split points of the 275-byte write frame, encoding 1,001 exposure steps, expired authority, unexpected differences and disconnects. Fixed tiny nonzero exposure values rounding to zero.
- Five work copies were created on the installed host, four in the main lab and one in a disposable clone. Fifteen Develop writes succeeded. Derived from both a master and an adjusted virtual copy. Verified +0.20 → +0.50 EV and a separate update of −0.25 EV, contrast −12, highlights −30, shadows +25, whites +8 and blacks −5. An independent `LrDevelopController` check read all six controls and their ranges. Mixed invalid inputs, empty and multiple selections, retargeting and edits to masters or existing copies were rejected.
- An independent test helper changed a new copy's native exposure from −0.25 to +0.40 EV. The first catalog read still returned the prior value before catching up. After adding the module guard, the old session disconnected, a new session rejected the stale revision and +0.40 EV survived. Two concurrent clients produced one successful edit and one `BUSY`. Retrying the old revision yielded `STALE_REVISION`.
- Dropped incoming stdio replies at the client after creation and an exposure edit separately. Fresh client and server processes recovered the recorded results with the same IDs without duplication. Lost write replies between plug-in and server were simulated only.
- Both catalogs started with four existing versions. An independent SDK check compared 180 Develop fields per version, object identity, edit count and last edit time. All four matched baseline. Full history stacks and mask fidelity remain unverified. With automatic XMP off and on in a clone, both JPEGs retained their bytes after quitting and reopening. No new sidecars appeared within this observation window.
- Original file digest, two preference files, live preference domain and 181 protected files passed verification. Images, test catalogs, private helpers, backups and receipts stayed outside the repository. Windows, production catalogs, masked derivation, rendering and release remain unverified.

## M0.6 Native previews · 2026-12-26

1. Use the M0.5 lab. Back up preferences and the test catalog with the host closed. Record source, regular catalog and preset baselines. Install the matching plug-in and select the adjusted virtual copy of a (+0.35 EV) alone in Library. Only online, unmasked SDR JPG at process version 15.4 is eligible.
2. For viewing only, pair `node dist/main.js --lab-preview` with `ReadyPhoto: allow lab previews for 10 minutes`. Pass the ID and revision from `get_selection` as `photo_id` and `expected_revision` to `render_preview`. Keep the before image on the client and request the new revision after editing. Clients may forward images to a model.
3. For the write test start a separate `ReadyPhoto: allow lab edits and previews for 10 minutes` session. Run `node tests/host-preview.mjs --create-lab-copy`. This starts the server with `--lab-write-preview` and adds one working copy per run. `LrExportSession` and `waitForRender` request a fresh sRGB JPEG up to 1024 px long edge. The server decodes with sharp, applies orientation and emits PNG without photo metadata. The official MCP client verifies the digest, decodes and measures mean 8-bit grayscale.

macOS 27.3 arm64, Lightroom Classic 16.0.0, Node 26.13.1. Ten successful renders in two runs, 945–1007 ms per request, all 768 × 1024. Source and derived baseline averaged 216.811, −1.65 EV averaged 122.334 and +1.35 EV averaged 235.477. Restoring +0.35 EV gave a mean absolute grayscale difference of 0.000 from baseline. Visual inspection of the second run showed consistent framing and orientation with less highlight texture in the bright version. Six stale revisions and two incorrect targets returned no pixels.

After normal exit, preferences and startup files matched the backup byte for byte. All 181 protected files, the original and both fixtures were unchanged. The eight existing versions retained all 180 Develop fields, edit counts and last edit times. No request staging directories remained.

Clean offline install, build and 16 automated tests passed. Mid-render changes were simulated. External source replacement, late renders after forced exit, HDR, display accuracy, other models’ visual judgments and Windows remain unverified. Review sharp and native dependency licenses and packaging before distribution.

## M0.7 Native JPEG export · 2026-12-26

1. Reuse the M0.6 environment on macOS 27.3 arm64, Lightroom Classic 16.0.0 and Node 26.13.1. With Lightroom closed, back up preferences, startup file and isolated catalog. Baseline the original, regular catalog and presets. Use the matching plug-in and select the adjusted virtual copy of a (+0.35 EV) alone. Tested one uncropped, online, unmasked SDR JPG at process version 15.4.
2. In Library choose `ReadyPhoto: allow lab JPEG exports for 10 minutes` and run `node tests/host-export.mjs --export-lab-copy`. It starts the server with `--lab-export` for status, selection and export only. Each run leaves two JPEGs. The first destination is `exports/sample_Final.jpg` under the lab root. Collisions use `exports/batch-<operation ID>/sample_Final.jpg`. No client paths or image replies.
3. `LrExportSession` requests JPEG quality 1, sRGB, no resizing, watermark or reimport, and location removal. The server preserves the encoded bytes. sharp fully decodes and exifr compares capture time, original UTC offset, subseconds, make, model, ISO, aperture, exposure time and focal length. All nine matched on all four files. Other EXIF, IPTC and XMP fields can differ. Review private metadata before sharing.

Run one covered direct delivery, batch fallback and normal replay. Staging then changed to write verified memory into a private file to avoid replacement during decode. Run two preserved both prior SHA-256 values while exporting the same name twice. The client transport discarded the first successful reply. A fresh client and server retrieved its receipt in 6 ms without creating another file. Both runs rejected stale revisions and same-ID argument conflicts. The other new export in run two took 1414 ms.

All four files measured 4110 × 5480 and 6,648,752 bytes each. macOS ImageIO independently decoded them and confirmed sRGB IEC61966-2.1, capture time, offset, subseconds and exposure fields. None had a GPS dictionary. Resized to 768 × 1024, run two differed from the M0.6 preview at matching settings by about 0.822 mean absolute 8-bit grayscale levels. Display accuracy remains unverified.

After exit both preference files matched byte for byte. All 181 protected files, original, two fixtures and the ten prior versions’ Develop digests, edit counts and last edit times were unchanged. No export staging directories remained. Clean offline install, build and 18 automated tests passed. Wrong size, offset, profile and incomplete files were simulated. Windows, custom paths, cross-volume output, cropping, HDR, abnormal exit and comprehensive metadata fidelity remain untested.

## M0.8 Gradient masks · 2026-12-26

macOS 27.3 arm64, Lightroom Classic 16.0.0, Node 26.13.1. The SDK reference lists masking operations on `LrDevelopController`. This Library experiment uses `getDevelopSettings` and `applyDevelopSettings` with `MaskGroupBasedCorrections`. Fields, blend behavior and timing are observations on this build. Compatibility with other versions is unknown.

1. Close Lightroom, back up preferences, startup file and test catalog, then baseline the source, catalog, presets and Develop fingerprints. Select the adjusted mask-free virtual copy of a (+0.35 EV, process 15.4, online SDR JPG). Choose `ReadyPhoto: allow lab mask copies and previews for 10 minutes` in Library. This also permits image replies to the client.
2. Run `node tests/host-masks.mjs --create-lab-copies`. The client starts the server with `--lab-masks`, derives a copy and adds a central radial gradient. Derive again with that group inherited. Add a top linear gradient and an additive combination of both. Set raw local exposure to −0.25 for each and then change each to +0.25 by sync ID. Six same-ID retries recovered receipts and six stale revisions were rejected.
3. Sample three 64 × 64 regions centered at (384,100), (384,512) and (384,920) in fresh 768 × 1024 PNG renders. Values below are changes in mean 8-bit grayscale from the preceding step. The bottom region is a control.

| Action | Top | Center | Bottom |
|---|---:|---:|---:|
| Create radial | 0 | −29.27 | 0 |
| Create linear | −44.22 | 0 | 0 |
| Create combined | −56.15 | −20.81 | 0 |
| Update radial | 0 | +50.08 | 0 |
| Update linear | +100.37 | 0 | 0 |
| Update combined | +22.79 | +84.42 | 0 |

Reopen the catalog, select the version with all three groups at +0.25 and restart the menu. Run `node tests/host-masks.mjs --check-reopened`. All 16 version audits matched, regional means repeated and direct edits to the old copy were denied. Then use `--derive-reopened` to create a new copy and change only radial exposure to −0.25. Center fell from 162.95 to 78.53 with unchanged top and bottom. An independent SDK comparison of every mask field found only the requested exposure change. The source stayed intact.

Three early attempts failed verification because the first read lacked generated IDs. The fix waits for IDs and reference points without repeating writes. Lightroom quit unexpectedly during restart before that round’s MCP writes. Two system reports were present and cause remains undetermined. Subsequent reopening and final verification succeeded. The lab retains ten original versions and seven additions, including one schema probe, three early unverified copies and three successful test copies. Preferences and startup file matched byte for byte after exit. All 181 protected files, source and fixtures were unchanged.

Clean offline install, build and 20 automated tests passed. Simulations included delayed or missing IDs, unrelated mutations and unauthorized edits. Regional sampling cannot establish full pixel or history equivalence. Arbitrary geometry changes, subtraction, intersection, AI masks, the 19-group case and Windows remain untested.

## M0.9 AI masks · 2026-12-26

### Official interfaces and observations

Checked `LrDevelopController`, `LrApplicationView` and `LrPhoto` in the API Reference bundled with the [Adobe Lightroom Classic SDK](https://developer.adobe.com/lightroom-classic) 16.0.

- `createNewMask` has been available since SDK 11.0 and requires Develop. The 16.0 reference lists subject, sky, background, objects, people and landscape for `aiSelection`. Only the first three were exercised. The controller acts on the current photo. Headless operation is unverified. Use `goToMasking`, `getAllMasks`, `getSelectedMask`, `selectMask` and local slider readback to verify identity.
- Two early probes encountered missing list or selected ID values and a third had a logging error. Computation may continue after creation returns. The tool polls for matching group and tool IDs without repeating creation. Check `needsUpdateAISettings` for pending edits. We did not call `updateAISettings`, which requires asynchronous write access and may update other AI edits. Offline operation was not tested.
- Adobe marks the Develop table experimental. On this build subject and sky used `MaskSubType` 1 and 2. Background returned controller subtype `object` with subcategory 22 and stored type 0 with subcategory 22. Initial strict matching rejected it. Support was added only after comparing both IDs. This does not enable arbitrary objects. The observed `local_Exposure` range was −4 to +4. Setting −1 produced `LocalExposure2012` −0.25. The full mapping remains unverified.

### Reproduction and results

macOS 27.3 arm64, Lightroom Classic 16.0.0, Node 26.13.1. Back up preferences, startup file and the isolated catalog with Lightroom closed. Use the online SDR JPG fixture at process 15.4 with all three M0.8 gradient groups. To avoid highlight clipping, derive a fresh copy with all three raw local exposure values at −0.25. The initial bright version missed the sky threshold at −1.87 in the top region.

1. In Library start `ReadyPhoto: allow lab AI copies, Develop and previews for 10 minutes`. Clients may forward previews to models. Reselect the baseline before each run of `node tests/host-ai.mjs --create-lab-copy subject`, substituting `sky` and `background` in turn. Each run creates a derivative and a neutral AI group, updates by ID and checks receipt replay and stale rejection. The background run is expected to report the known regional assertion failure on this fixture.
2. Compare the same three 64 × 64 regions as M0.8 in native 768 × 1024 previews. Neutral masks had zero full-frame mean absolute grayscale difference from baseline. The table gives changes in 8-bit mean grayscale after adjusting exposure. Target regions must fall by more than 2 and control regions must change by less than 1 in absolute value.

| Type | Top | Center | Bottom | Regional check |
|---|---:|---:|---:|---|
| Subject | 0 | −10.54 | 0 | Passed |
| Sky | −47.81 | 0 | 0 | Passed |
| Background | −47.83 | −3.33 | −45.10 | Center exceeded tolerance |

Reopen and select each result with `--check-reopened` in place of the creation flag. All three read back and refused edits on old copies. Independent resampling reproduced all values. A smaller 32 × 32 background control changed by −0.61. The original 64 × 64 criterion still applies. These samples cannot isolate the cause of the boundary difference.

Select a reopened neutral subject version and run `node tests/host-ai.mjs --derive-reopened subject`. Center fell by 26.31 with unchanged top and bottom. Independent SDK comparisons matched every subject field except local exposure and all three gradient digests. All 28 version audits matched across reopening. The final catalog held the 17 original versions and 12 experimental copies. Original and fixture bytes were unchanged. Preferences and startup file matched byte for byte after exit and 181 protected files matched baseline.

Clean offline installation, build and 22 automated tests passed. Background precision remains below tolerance. People, objects, landscape, multiple AI groups, segmentation boundary edits, forced AI updates, full history and Windows remain untested.

## M0.10 HDR and SDR · 2026-12-26

macOS 27.3 arm64, Lightroom Classic 16.0, SDK 16.0. Single gain-map JPEG, no exposure merge. [Adobe HDR help](https://helpx.adobe.com/lightroom-classic/desktop/process-and-develop-photos/hdr-output.html) describes application features. The experimental SDK Develop table lists `HDREditMode`, `HDRMaxValue` and SDR controls. Both imports started in mode 0. The export provider exposed `LR_enableHDRDisplay`. Switching it in `LrExportSession` worked on this build. No stability guarantee was found.

1. Back up and isolate as above. Run `swift tests/hdr.swift make` in a prepared lab without prior charts. Import both and select only the hdr.jpg master. A temporary Library menu ran the Lua probe. Use `tests/Range.lrplugin` for repetition. Only a new virtual copy received writes. Mode read back as 1 and exposure as 0 and −1. Existing output blocked a repeat by assertion. The packaged test menu now returns early instead, without a second UI run.
2. After building, run `node tests/host-hdr.mjs` for gain maps and decode, then `swift tests/hdr.swift check` for independent expansion into extended linear sRGB. Check red at six patch centers within 0.04, with SDR white at 1. Brightest patch below.

| JPEG | Size | Gain map bytes | Linear value |
|---|---|---:|---:|
| hdr / sdr | 1200 × 800 | 25955 / 0 | 3.822 / 0.956 |
| before / after | 600 × 400 | 83921 / 106376 | 3.840 / 1.908 |
| full / fallback | 1200 × 800 | 301237 / 0 | 3.841 / 0.839 |
| preview (SDR, −1 EV) | 600 × 400 | 0 | 0.673 |

Both SDR outputs matched the corresponding HDR base layers. Clean offline install, build and 23 tests passed. A separate stdio client requested copy, preview and export with the gain-map chart. All returned `UNSUPPORTED_HDR` before dispatch. No MCP HDR delivery. Camera HDR, other containers, display luminance, HDR reopening and Windows remain untested.

Develop tables and edit counts matched for 29 prior lab versions. Only a FilterList key appeared on both new masters across reopening. Edit counts stayed zero and source bytes matched. Both preferences and 181 protected files matched at restoration. A subsequent daily catalog session was detected and left alone. Runtime files changed. The primary catalog database, presets and original still matched at recheck.

### M0.9 background retest

Compared three reopened native renders. The old 768 × 1024 center control included snow between the legs. Retain its −3.33 result. Keep the 64 × 64 area and absolute protection threshold below 1. Coat center (384,448) changed by 0 and −11.35 for background and subject respectively. The 8 × 8 snow control at (384,540) changed by −48.75 and −0.11. Corrected sampling only. This sample passed without establishing general edge accuracy.

## M0.11 Standalone runtime and installers · 2026-12-26

Revision `c857c7e`. Build host macOS 27.3 arm64 with development Node.js 26.13.1. Used [Node.js SEA](https://nodejs.org/api/single-executable-applications.html) and [official 26.15.1 checksums](https://nodejs.org/dist/v26.15.1/SHASUMS256.txt). Snapshots, code cache and extra runtime arguments disabled. Package sharp 0.35.6 native modules and libvips per target. The executable launches independently. Image operations need the companion libraries.

### Reproduction

Use an Apple Silicon build host with npm, Apple command-line tools and msitools (tested 0.106 with wixl, msiextract and msiinfo). Packaging fetches the official runtimes and locked Windows dependencies and creates unsigned prototypes in a temporary directory. Use the directory printed on the first line of the packaging command in the final step. Keep these packages off daily systems.

```sh
npm ci --ignore-scripts
npm test
node scripts/package-lab.mjs
bash tests/verify-packages.sh "<build-directory>"
```

### Evidence

- Clean offline project dependency install, build and 23 automated tests passed. Separate package checks followed. Both packages contained 15 allowlisted Lua files and the Node license. No SDK, test fixtures or personal assets. Extracted files matched staged bytes.
- PKG 50.20 MiB, 19 files. The arm64 executable and two native libraries passed local signature integrity checks. Ad hoc executable signature, unsigned package. No Homebrew dynamic dependencies observed. An independent client launched the extracted executable from a path containing spaces with isolated home and system-only PATH. Only two read-only tools appeared by default. With export enabled, a simulated host delivered a synthetic JPEG over the paired transport. Parsing, decoding and output bytes passed. Lightroom was not launched.
- MSI 48.35 MiB, 20 files. x64 installer database with 64-bit components under ProgramFiles64Folder. EXE, native binding and both DLLs are x86-64. Generated an unsigned copy of the verified runtime before embedding the server and recalculated the PE checksum to avoid retaining an invalid signature. No Windows execution.
- Release still needs dependency license and notices review, production signing, notarization and Gatekeeper, Windows trust checks, clean installation without developer tools, upgrade, uninstall and real host tests. No distribution credentials used or changes to Lightroom, system installer records or client configuration.
