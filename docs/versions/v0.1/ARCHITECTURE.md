[Home](../../../README.md) · [简体中文](ARCHITECTURE.zh-CN.md) · [Requirements](PRODUCT.md) · [Plan](PLAN.md) · [Acceptance](ACCEPTANCE.md)

# ReadyPhoto architecture · v0.1

## RC 3 · Persistent trust boundary

Local setup exclusively creates a private grant. MCP cannot issue it. Bind one directory and catalog by absolute path, device, inode, creation time and a nonce. Startup polls only the dedicated request file. Before import, the bundled verifier checks folder and catalog identity, direct child and digest. Each operation retains session and source checks. Advancing rotates scope. This does not defend against same-account compromise or guarantee an atomic transaction across filesystem and catalog.

Proposed design. The first prototype must demonstrate a trusted local session, reliable copy identity and current native renders on both platforms.

See [M0 feasibility](FEASIBILITY.md) for channel authentication, catalog constraints and gaps. The production tool contracts and rendering workflow remain design targets.

## Beta 6 · Batches and gradients

Validate paths, digests and decoding before launch. The plug-in displays the complete list and retains the approved queue in memory only. Advancing needs the current scope and a signed command. Recheck the next file and catalog, import if needed, rotate the session, revision and editor and isolate previous copy rights. Inspect status and selection after failures or lost replies. Do not retry automatically. Ending a grant does not roll back imports or exports.

`apply_gradient` uses the normal target, revision and operation ID. Coordinates are integer percentages from 0 to 100. Radial takes left, top, right, bottom. Linear takes full and zero effect x/y pairs. Combined concatenates both into eight coordinates. Local exposure is nonzero within ±2 EV in 0.01 EV steps. Create up to eight groups per copy per grant. To change exposure supply a new group's ID without coordinates. Check group digests and full Develop readback. Inherited, previously authorized and manually changed groups cannot be updated by ID.

## Beta 5 project file authorization (RP-10)

Accept direct children of one configured project root in edit modes only. An explicit request may launch the fixed host. Bind the short-lived request to path, digest and expiry. Confirm file, catalog, possible import and output in Library. Recheck the master by path and selection before issuing a distinct project session. Bind output to the project and preserve manual session policy.

## macOS 0.1.0-beta.4 sessions

A Library menu writes the catalog, selected JPEG path and digest, mode, versions and expiry into the private `~/.readyphoto` directory. Manual sessions do not accept client source paths. The plug-in checks grant contents and the request digest. Leaving Library or changing catalogs ends the session. A version of the same original can be a source. Another original returns `TARGET_CHANGED`. Only registered or successfully reauthorized working copies can be edited and delivered. End Session and normal shutdown remove the grant.

Read via `get_status`, `get_selected_photos` and `get_develop_settings`. The selection reports names, dimensions, master relationship, working copy state, mask count and six controls. Pass `photoId` and `revision` as `photo_id` and `expected_revision`. Use `create_virtual_copy` to derive and `apply_develop_settings` to set absolute values and read differences. Both and `export_photos` require a unique 32-character lowercase hexadecimal `operation_id`. Identical requests replay receipts. Conflicting arguments are rejected. Query known outcomes via `get_operation`. Historical receipts never restore write permission. Only image mode registers `render_preview`.

Coverage is limited to Lightroom 16.0.0, process version 15.4 and uncropped SDR JPEGs up to 32 MiB and 64 MP. Detected gain maps block conversion. Other HDR encodings may go undetected. Preview long edge is at most 1024 px. Exports are unscaled. Abrupt exits may leave grants, requests or render files. Stop retries and inspect the client and host if busy persists.

Five seconds after a session request expires, the next probe claims cleanup by old ID and checks the file contents again. Active and malformed requests stay untouched. An intent without a complete receipt remains `UNKNOWN` and must never be retried automatically. Interrupted renders may leave files for manual review. Check output write and search permissions before dispatch and delivery. The conservative MPF veto can also reject non-HDR multi-image files.

Selection and dispatch share a JPEG decode check. Truncated scans return `INVALID_SOURCE`. Without EXIF, renders still require correct dimensions, orientation, sRGB and full decoding. Compare capture fields present in the source. Export receipts report a relative path and omit the local output root.

### Activity and resumption

The first seven manifest lines bind the grant identity. Renewal updates only the eighth line. Authenticated operations already in progress can finish across the idle boundary. Request deadlines, explicit revocation and target checks still apply. The plug-in renews on successful reads, creation, adjustment or native rendering. The server checks final delivery separately. M0 lab menus retain their ten-minute limit.

Private `work-*` records are keyed by a digest of catalog, source path, file digest and copy UUID. They store only the immediate source ID and a verification digest. Resumption checks UUIDs, local IDs and full Develop digests for the selected copy, immediate source and master. Missing records, changed sources, other copies and read-only grants do not restore writes. These records persist independently of short-lived grants. Removing them prevents resumption.

## M0.11 lab contract

M0.11 bundles the server with esbuild and embeds it in a Node.js SEA. Resolve the native image binding relative to the executable. Ship matching libvips and the Lua plug-in with it. Runtime needs neither npm nor build tools. Packages only place files and do not register MCP or enable the plug-in. Lab identities and installer version 0.1.11 are reserved for testing.

M0.10 verified HDR Develop, previews, full-size export and explicit SDR fallback for a gain-map JPEG in a separate test plug-in. Standard MCP experiments remain SDR-only and reject detected gain-map sources with `UNSUPPORTED_HDR`. Replay recorded receipts first. Before dispatch, check the only actionable source a (JPEG, up to 32 MiB and 64 MP). Reject a sharp gain map or ISO or Adobe marker, even if incomplete. Recheck preview and delivery bytes before conversion or publication. Absence of markers cannot establish SDR for arbitrary files.

The server registers copy and global Develop tools together only with `--lab-write` or `--lab-write-preview`. The plug-in separately requires a manually started ten-minute Library edit session. The handshake verifies the matching build. Authentication covers the operation, operation ID, target, expected revision, all arguments and the current challenge. Commands are withheld until the handshake verifies.

Standard previews require `--lab-preview` or `--lab-write-preview` and separate plug-in menu consent. Preview, export and AI requests use a 30-second transport window. Check the single selection and revision before and after rendering into a fresh random directory. No client path is accepted. The signed response binds the target, revision and JPEG digest. Verify one regular file, a 4 MiB cap, digest, decode and dimensions. Return PNG with its SHA-256, source, verification time and dimensions. Normal completion removes that request’s staging directory.

Export requires `--lab-export` and the Library export menu. Accept only `photo_id`, `expected_revision` and `operation_id` for one virtual copy. Separate export and preview frames reuse revision checks and the intent journal. The plug-in rechecks selection around rendering and signs the JPEG digest. The server caps JPEGs at 32 MiB and 64 megapixels, fully decodes and checks capture fields present in the source. Write the verified bytes to an exclusive staging file and create the destination via a same-volume hard link. On collision create an exclusive batch directory. Fail closed without hard-link support. The receipt reports a relative path, revision, digest and output properties. A replay describes past delivery and does not verify continued file existence.

Mask experiments require `--lab-masks` and a dedicated Library menu. They expose selection, status, copy, preview and `apply_lab_mask`. Supply target, revision, operation ID, `mask` and `localExposure`. Append `radial`, `linear` or `combined` once each, or update one group using its 32-digit hexadecimal `maskId` from `get_selection`. Only raw ±0.25 is supported. EV equivalence is unverified. Copies may inherit IDs, so bind the target to photo and revision.

AI experiments require `--lab-ai` and a separate Library menu authorizing copies, previews and module switching. Only the three known M0.8 gradient groups and an optional fourth AI group qualify. On a copy derived this session, `apply_lab_ai_mask` takes photo ID, expected revision, operation ID and `ai`. Supply `subject`, `sky` or `background` to create one group. In a separate call pass its sync ID from `get_selection` to set local exposure to −1. No mask bitmap or arbitrary Develop table is accepted.

Open masking in Develop and poll up to 60 times at 250 ms intervals. Match controller and Develop IDs, verify target, source and master, and recheck group and tool identity before adjusting. Return to Library on a valid session to check AI update status and the full Develop fingerprint. Stop on lost authority, changed target or unexpected results without automatic retries or global AI updates. The controller acts on the current photo. Avoid changing selection, modules or sliders during the operation.

Only exact lab templates qualify. At creation Lightroom may supply internal IDs and expected reference points. Recheck up to 20 times at 50 ms intervals. Keep an independent expected table and verify the entire Develop fingerprint, source and master after writing. Quarantine failures without automatic undo or repeat writes. Prior-session copies can serve as sources but cannot be edited.

The lab uses `photo_id` and `expected_revision`. The revision digest binds the session, photo UUID, catalog-local photo and master IDs, fixture and recursively sorted Develop settings. Creation checks a unique selection, pre-existing copies, the SDK result, newly selected object and complete settings digest. Only verified new copies enter the working set. Recheck the target and source inside write access and compare the entire settings table after commit. On failed verification, stop editing that copy without automatic undo.

Same-ID retries read local receipts. Standalone `get_operation`, cross-session write authority and production catalog handles are outside the lab. See [feasibility](FEASIBILITY.md) for limits and reproduction.

## Components and lifecycle

```text
Codex or another compatible client
  │ MCP over stdio, client-managed process
  ▼
readyphoto-mcp · TypeScript + Node.js
  ├─ contracts, access boundaries, validation and operation journal
  ├─ macOS / Windows adapters and file verification
  └─ local bridge, test LrSocket first
         │ authenticated loopback
         ▼
ReadyPhoto.lrplugin · Lua
  └─ Adobe Photoshop Lightroom Classic SDK
         └─ active catalog → working copy → Develop → render and export
```

Use the [official TypeScript SDK](https://modelcontextprotocol.io/docs/sdk) and [stdio transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio). Reserve stdout for MCP messages and send sanitized diagnostics to stderr. Client probes must never launch the host or edit a photo.

The [Adobe Lua SDK](https://developer.adobe.com/lightroom-classic/) handles native catalog operations, write transactions and rendering. No arbitrary Lua, shell, SQL, SDK method selection or UI automation. A single plug-in session owns the catalog write queue. A second writer receives a busy response. On client exit, release the connection and temporary previews while preserving Lightroom, final files and minimal reconciliation records.

Share tool contracts, operation states, errors, plug-in logic and fixture definitions. Isolate host discovery, launch, installation, permissions, paths and decoder differences. Development needs Node.js. Release packaging aims to include the runtime.

## Local bridge prototype

1. Test LrSocket directions, port allocation, startup timing, framing, disconnection callbacks and reconnection. Keep bridge and MCP versions independent. Verify each networking capability in the embedded runtime.
2. Require loopback-only connections. Store short-lived session state in a per-user directory with verified macOS permissions or Windows ACLs. Keep credentials out of command lines, logs and shared temporary folders.
3. Authenticate both endpoints and check protocol major version, plug-in version, host capabilities and catalog identity. Reject expired sessions. If binding or authentication cannot be verified, disable writes and evaluate a private per-user message queue.
4. Bound message size and validate request ID, operation, target, revision, deadline and arguments. Stage large renders privately. Return only approved previews or summaries.
5. Invalidate stale handles on disconnect. Recheck capability after catalog switches, host restarts or window state changes. Return `NEEDS_INTERACTION` if the host needs focus or modal input.

## Proposed tools

Use strict JSON Schema inputs. Require an operation ID and expected revision for mutations. Return actual target, status, warnings and retry conditions.

| Tool | Input | Result |
|---|---|---|
| `get_status` | Optional connectivity probe | Service, host, plug-in, protocol, capabilities, catalog handle |
| `get_selected_photos` | Catalog handle | Session-scoped photo handles, source relationships, names, count and availability |
| `get_develop_settings` | Exact photo handle | Revision fingerprint, tone settings, crop and mask summary |
| `create_virtual_copy` | Source, expected revision, operation ID, name | New handle, lineage and inheritance check |
| `apply_develop_settings` | Working copy, revision, operation ID, allowed absolute values | New revision, actual and unexpected differences |
| `render_preview` | Version, revision, size cap | Versioned native preview and dimensions, or local summary |
| `export_photos` | One working copy, revision, destination handle, operation ID | Verified file, metadata and exceptions |
| `get_operation` | Operation ID | Phase, known outcome and reconciliation requirement |

Reject multi-photo mutations in v0.1. Map exposure, contrast, highlights, shadows, whites and blacks to verified host process fields. Check host precision and bounds by readback. Respect the preview policy on all tools.

### Exposure example

After reading +0.2 EV and verifying inheritance, the client translates “add 0.3 EV” into this absolute request.

```json
{
  "operation_id": "edit-0002",
  "photo_handle": "working-copy-b",
  "expected_revision": "rev-b1",
  "settings": { "exposure_ev": 0.5 }
}
```

Return the known outcome for a repeated operation ID and payload. Conflicting reuse returns `OPERATION_CONFLICT`. A manual change invalidates the fingerprint and yields `STALE_REVISION`. Isolate the working copy and stop delivery on failed readback or unexpected changes. Never undo concurrent user edits automatically.

## Writes and recovery

1. Bind handles to session, catalog, original and copy identity. Record immediate lineage separately from the host's master-photo relationship. Cross-check paths and display names.
2. Check file availability, format, dynamic range, permissions and process version. Snapshot the source settings and record authorized output roots. Revalidate the target immediately before selection-dependent calls. Warn before changing selection.
3. Track `pending → running → verifying → succeeded`, plus `failed`, `cancelled` and `unknown`. Journal the request digest privately before writing. A lost acknowledgement requires inspection of copies and files before any retry. Honor cancellation at safe boundaries.
4. Fingerprint readable Develop settings, masks, process version and crop. Exclude volatile timestamps. Invalidate on source file changes. Bind preview cache keys to revision, rendering spec and color space. Report verification gaps.
5. Render into private staging within the authorized output root. Verify decoding, dimensions, orientation, color profile, capture time and known offset. Check the revision again. Publish without replacement and use a new batch folder on collision. Clean only owned staging files.
6. Resolve real paths and enforce authorized roots, including symbolic links, junctions, case differences, volumes and collision races. Separate render success, file verification and visual approval.

## Platforms and installation

| Topic | macOS lead | Windows later |
|---|---|---|
| Initial target | Apple silicon, Lightroom Classic 16.0 | Native Windows 11 x64, record actual host version and prefer the same major |
| Launch and paths | Application bundles, spaces, Chinese paths, privacy permissions | PowerShell, install discovery, drive letters, ACLs, long Unicode paths |
| Plug-in | Initially enable manually via Plug-in Manager | Verify native plug-in load and upgrade independently |
| Distribution target | GitHub source first, disclose signing and notarization for binaries and PKG | Standalone EXE, MSI, signing and installation |

Consult [Adobe plug-in loading guidance](https://helpx.adobe.com/lightroom-classic/desktop/export-photos/export-presets-settings-plug-ins.html) and prefer per-user installation with minimal privileges. Register the local command using the [Codex MCP guide](https://developers.openai.com/codex/mcp/). The proposed form `codex mcp add readyphoto -- <absolute-executable-path>` requires platform-specific quoting and only registers the service. Share installation logic across setup, update, doctor, uninstall and package entry points. Detect registration conflicts, roll back failed changes and remove only owned items.

## Separate validation tracks

- **Masks** — Test identifiers, adjustment units, combinations and round trips on disposable copies. Distinguish documented APIs from observed fields. Report preserving, editing and creating AI masks separately. Block edits when unrelated masks cannot be preserved.
- **HDR** — Verify detection, native processing, rendering, gain maps and SDR fallback independently. Match HDR outputs to the edited image. Return `UNSUPPORTED_HDR` for unverified paths. Record display tests separately.
- **Background operation** — Test background, minimized, module switch, selection changes and dialogs per operation. Host exit and system sleep interrupt work.
- **Performance** — Measure cold and warm connection, preview and export times with hardware, sample sizes and cache conditions recorded.
