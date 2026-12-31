[Home](../../../README.md) · [简体中文](OPEN_SOURCE.zh-CN.md) · [Roadmap](PLAN.md) · [Acceptance](ACCEPTANCE.md)

[1.0.0 local acceptance and latest package checks](../v1.0/LOCAL-ACCEPTANCE.md) · [Data, revocation and removal](../v1.0/LOCAL.md)

# ReadyPhoto v0.1 open-source review

**0.1.0-rc.3 · Local preparation only. Hold both public source and PKG distribution.** Engineering checks are recorded separately from permissions. Adobe authorization for this project remains unconfirmed. Target a source-first macOS v0.1.0. The current v1.0 roadmap requires core scenarios on both platforms. Windows remains untested.

**Candidate review.** The official link still resolves to the June 18, 2024 terms. An automated reply leaves region, inference and distribution permissions unresolved. The lock inventory matches. The user package includes the Node license. Third-party notices, corresponding libvips source and replacement verification remain incomplete. Counts below are historical. Keep the 39 commits with personal identities private. Review a separate source snapshot independently of publication permission.

## Code and branding

[MIT](../../../LICENSE) covers only original ReadyPhoto code that contributors have the right to license. Retain the copyright and permission notices. Adobe tools, third-party components, brands, icons and photos are excluded from this grant. Confirm display and redistribution rights for non-code files individually before publication.

Both home pages first use Adobe Photoshop Lightroom Classic in full to describe compatibility. The independent landscape and checkmark icon uses no Adobe logo or certification badge. Avoid implying endorsement. Review [Adobe trademark guidelines](https://www.adobe.com/cc-shared/assets/pdf/legal/documents/adobe-trademark-guidelines.pdf), [product naming guidance](https://developer.adobe.com/lightroom/lightroom-api-docs/getting-started/branding-guidelines/) and Developer Terms §8. Confirm approval conditions and whether feature icon requirements apply to text-only plug-in menus. ReadyPhoto name clearance is pending.

## Questions for Adobe before proceeding

Reviewed [Classic SDK](https://developer.adobe.com/lightroom-classic) 16.0 build 202611041403-7ac14c66. No separately named license or EULA file was found in the archive. Samples carry Adobe copyright notices. No product-specific exception to the following requirements was identified. The [official link](https://www.adobe.com/go/developer-terms) returned [Developer Terms](https://wwwimages2.adobe.com/content/dam/cc/en/legal/servicetou/Developer-Terms-en_US-20240618.pdf) matching the retained copy, SHA-256 `acfa1ab173c25eb490c531c144ff0c2c5a62ca578a00c788162069b82add13a7`. Recheck applicable agreements and updates before release.

1. **Regions and channels.** §§3.1 and 6.17 cover developer accounts, use of developer tools in restricted countries including mainland China, and enabling users there to use developer software. Both regional activities need specific Adobe authorization. Signing in, accepting terms and downloading do not establish it. Pause affected SDK use and public distribution. Ask [Adobe Developer Support](https://developer.adobe.com/developer-support/) for written clarification of scope and whether §§5.1–5.2 require approval or restrict channels for GitHub source, user builds or PKGs.
2. **Materials.** Under §§4.1, 4.5–4.6, 6.3, 6.6 and 6.8, exclude the SDK, its documentation, samples, resources and Adobe binaries. Avoid imposing project or dependency terms on Adobe tools. Confirm distribution conditions even for original source alone.
3. **AI and data.** §6.16 restricts use of Adobe software and derived information to create, train, test or improve AI or identify people. Confirm existing-model inference and downstream data policies. Even read-only mode shares selection and settings with the client. Mode 3 can supply preview pixels. Clients may forward data to models. Keep outputs out of training and evaluation pipelines. Check §6.11 on re-identification.
4. **User obligations.** Local sessions can contain catalog and source paths. Receipts and working-copy records may outlast authorization. Exports retain capture metadata. The 30-minute idle timeout ends access only. Under §§6.10, 6.13 and 6.15, address privacy notices accessible from the distribution page and product, third-party sharing, deletion procedures, support and a compatible end-user agreement before release. MIT alone does not establish compliance.

## Dependencies and installer

The [inventory](DEPENDENCIES.tsv) lists 83 non-root lock entries including 37 runtime and optional targets and 46 development entries. Verify from the repository root.

```sh
node scripts/dependency-inventory.mjs | cmp - docs/versions/v0.1/DEPENDENCIES.tsv
```

- A clean offline Apple Silicon install yielded 32 packages including 11 runtime packages. Versions and declared licenses matched the lock. Optional targets for other platforms received only a lock review. The inventory does not describe the exact binary payload.
- MCP core/server 2.6.0 declare Apache-2.0. The [license transition notice](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/LICENSE) preserves some MIT contributions. Sharp 0.35.6 and its native binding use Apache-2.0. Exifr 7.1.3 and Zod 4.6.7 use MIT. Retain applicable MIT, ISC and other notices and check [Apache §4](https://www.apache.org/licenses/LICENSE-2.0) for license text, modifications and applicable NOTICE obligations, including embedded code.
- The expanded local Beta 4 user PKG matched staging. It contained the executable, 20 Lua files, sharp binding, libvips and a license matching Node 26.15.1. Build home path strings were also present in upstream Node and libvips binaries. No local username matched. A complete set of other third-party notices was missing.
- `@img/sharp-libvips-darwin-arm64` 1.3.5 declares LGPL-3.0-or-later. Its version table lists 28 entries including libvips 8.18.8. Its README additionally lists libnsgif. Reconcile actual builds, mixed licenses and patent terms. Before distribution supply applicable [LGPLv3](https://www.gnu.org/licenses/lgpl-3.0.html) and [GPLv3](https://www.gnu.org/licenses/gpl-3.0.html) texts and corresponding source access. Verify replacement or relinking and installation requirements. Dynamic linking alone does not establish compliance. Retest downloaded installation, rollback and removal on a system without developer tools.

## History and reproduction

The initial review covered one local branch, no tags or remotes, 40 commits, 183 trees and 447 blobs including four dangling blobs. Identity fields in 39 commits contained personal information. Keep internal history private. Never push it directly. Screened names, modes, contents, commit messages and refs for credentials, personal paths, internal collaboration files, photos, catalogs and presets. No additional clear sensitive findings. No whole-file digest matches against the SDK or eight-line Lua window matches after stripping whitespace and full-line comments. Rules can miss modified fragments or unknown sensitive data.

Export only the reviewed commit with `git archive` into a fresh directory. Initialize independently with one root commit under the project identity. Exclude old Git metadata. Compare Git trees, recheck all objects, identities, refs, absence of remotes and `git fsck --full`. Repeat after changes. In another clean directory run `npm ci --offline --ignore-scripts --no-audit --no-fund` with a warm cache and `npm test`. All 33 tests passed locally. This covers build and automation only. No host retest, independent machine or Windows verification. Resolve blockers and obtain release authorization before publication.
