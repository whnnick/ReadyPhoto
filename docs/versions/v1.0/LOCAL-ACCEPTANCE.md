# ReadyPhoto 1.0.0 · macOS local acceptance

[Local use and privacy](LOCAL.md) · [RC3 baseline](RC3-ACCEPTANCE.md) · [Open-source review](../v0.1/OPEN_SOURCE.md) · [简体中文](LOCAL-ACCEPTANCE.zh-CN.md)

The goal is to verify launch, working copies, the 16-image batch, recovery and native Develop on Lightroom Classic 16.0 with one Apple Silicon payload. Results apply only to this local build. Public distribution and Windows acceptance remain separate.

## Build and maintenance

| Requirement | Result and evidence |
|---|---|
| Offline build | All 76 automated tests passed in the working tree and a separate source tree after offline installation of locked dependencies. Both trees ran the [package checks](../../../tests/verify-packages.sh) against the same PKG, standalone STDIO and simulated export. |
| Trusted cold start | The [batch case](../../../tests/host-pro.mjs) launched a stopped host. Initial monitoring recorded one foreground switch of about 0.16 seconds and return of focus. No external activation workaround was used. |
| Empty window guard | The [file check](../../../tests/cold-launch.sh) covered paths with spaces, missing lock, wrong process, another file and a closed file. The live host used the normal window path. Full fallback activation remains unverified on a live host. |
| Maintenance | [Temporary home checks](../../../tests/maintenance.sh) used real payloads with simulated Installer and receipts. Injected upgrade failure restored RC3. Upgrade, repeat setup, downgrade rejection, unknown file protection, uninstall and configuration retention passed. |

## Live regression on one payload

- Isolated catalog and test copies. full16 and recover16 covered five JPEG, three HEIC and eight RAW inputs. Derived copies, set exposure, highlights, shadows, texture and vibrance, then verified readback, before and after previews, output digests and dimensions. All 16 separate exports decoded successfully, totaling 107894565 bytes.
- Terminated the isolated server process after verifying export eight. Lightroom stayed open. The reversed list was rejected. The original order resumed at image nine. All 16 operation IDs were unique and final receipt verification passed. No mid-write power loss or host crash was simulated.
- Compared matched RC3 batch outputs using identical settings, decoded to sRGB with the long edge capped at 640 pixels without enlargement. Fourteen pairs matched channel for channel. The remaining two had maximum channel differences of 3 and 1 out of 255. Cause undetermined. This reduced-size regression does not establish aesthetic quality.
- The auto, denoise, blur, fine, wb, roundtrip and local cases exported successfully after checking Auto Tone, CR2 Denoise, Lens Blur, local tones, Auto White Balance, supported XMP exchange and local detail. [RC3](RC3-ACCEPTANCE.md) format and fine AI selection limits still apply.
- Backed up preferences before testing, quit normally and restored afterward. Verified both preference files, original trust, 491 protected files, test inputs and existing outputs. The ski copy matched the original.
- Upgraded this account from RC3 to receipt 0.9.32. Repeat setup skipped installation. Installed files matched the tested payload. A fresh Codex process registered 23 tools and returned HOST_NOT_RUNNING with Lightroom closed. Client configuration checksum matched.

## Distribution review

- The inventory matches 83 lock entries including development and optional targets. The expanded PKG has 33 files. It includes the project MIT text, Node license, license texts for ten runtime dependencies, and libvips version and component information. Tested personal markers and complete private key patterns did not match. The executable and dynamic library still contain upstream build account paths.
- Adobe regional, distribution and AI inference terms, trademarks, user agreement and support channel remain unresolved. The checks below do not establish permission to distribute.
- Internal history retains 39 commits with non-generic identities. A client configuration path in the simulated maintenance test triggers review. Do not push internal history. Export and review the candidate source separately.
- No first installation on a fresh Mac or separate account. No distribution signing or notarization. Windows untested. No remote, tag or release created.

## Prepublication retest on the same 1.0.0 payload

### Native Develop

- The [host harness](../../../tests/host-pro.mjs) adds blur-blade, blur-ring, blur-soapbubble and blur-anamorphic. Four distinct virtual copies passed shape and amount 35 readback, copy and revision checks, changed previews and export digests. With the earlier Circle case, all five passed on one JPEG. Visual quality per shape was not graded.
- SDK 16.0 lists people and landscape for LrDevelopController.createNewMask. A separate diagnostic plug-in called aiSelection on copies without masks and sampled once per second for 16 seconds. People on a portrait and landscape on a snow scene produced no new Develop group and unchanged settings digests. The sky control on the snow scene yielded one controller and one Develop group from second one. The probe deliberately returned VERIFY_FAILED without applying adjustments. Cause unknown. This does not establish universal SDK failure. Only subject, sky and background remain exposed.
- Both rounds backed up preferences first and verified restoration, original trust, 491 protected files, existing outputs and inputs. The installed payload matched staging. All 76 automated tests, macOS package verification and installation diagnostics passed.

### First use

Run `bash tests/clean-home.sh KIT`. With temporary HOME and CODEX_HOME, expand the real PKG, check domain and payload, and register image mode with the real Codex CLI. Only Finder reveal is stubbed during registration. Repeat registration preserved settings. The server PATH excludes developer tools. The driver uses Node. Without a project and with an injected empty project, tool counts were 12 and 23 respectively. No photo authorization. This test does not perform Installer writes or create receipts.

A fresh Apple Silicon system still needs a snapshot without prior installation, receipts or developer tools. Follow the [installation guide](../v0.9/RELEASE.md) to check first install, system prompts, plug-in loading, approval, isolated export, upgrade, rollback, uninstall and retained settings. Record OS version, kit digest and receipts. No separate test system was available here.

### libvips evidence

Run `node scripts/libvips-review.mjs NEW_DIR [CACHE_DIR]` with a new output directory outside Git. Optional cache filenames match the [manifest](../../../scripts/libvips-sources.txt). A repeat GNU download hit a TLS error. Previously downloaded inputs passed offline verification of 35 SHA-256 digests. A changed patch was rejected. Digests establish repeatability, not upstream signatures.

- The [1.3.5 recipe](https://github.com/lovell/sharp-libvips/tree/v1.3.5) matched all 28 installed version entries. Collected 28 source archives, four patches, the recipe archive and full [LGPLv3](https://www.gnu.org/licenses/lgpl-3.0.txt) and [GPLv3](https://www.gnu.org/licenses/gpl-3.0.txt) texts. Extracted top-level notices plus COPYING for libnsgif bundled inside libvips 8.18.8. Evidence is separate from the PKG.
- Changed only the temporary dylib install ID and signed it ad hoc. The executable stayed byte-identical. STDIO and simulated JPEG export passed before and after. No independent rebuild. The librsvg recipe updates its Cargo lockfile, so the archive alone cannot confirm all Rust inputs. Review nested notices, patent terms, exact corresponding source and delivery, and replacement under final signing before binary distribution. The source candidate excludes these binaries.

## Public v1.0.0 kit

The preceding local review predates publication. The public source snapshot excludes internal history. The [asset builder](../../../scripts/release-macos.py) takes the verified kit, libvips evidence and a new output directory, in that order. The installation ZIP contains the same PKG as the tested build, updated documentation and separate licensing materials. Its extracted contents passed temporary-home registration, tool counts, STDIO and the simulated export before and after the library replacement check. The separate source ZIP supplies the 35 pinned inputs for offline review. Publication does not resolve the limitations above.
