# ReadyPhoto 1.1.0 · Background queue

[Home](../../../README.md) · [Acceptance](ACCEPTANCE.md) · [Privacy and limitations](../v1.0/LOCAL.md) · [简体中文](PRODUCT.zh-CN.md)

## Using Codex

Configure an editing project and grant persistent access to the folder and catalog in Lightroom. Restart the client and Lightroom after upgrading. Keep the same grant. Try this request.

> Use ReadyPhoto project_queue to process all originals in this project. Make a virtual copy per photo, adapt the tones and export full-size SDR JPEGs. Report failures and photos needing review.

For selected photos, supply names so the client can submit ordered absolute paths. Use all only on explicit request. It snapshots eligible non-hidden regular files directly in the folder at startup, excluding _Final.jpg and _Final.jpeg. A filename cannot establish provenance. Use explicit paths in mixed folders. Files added later need another job.

## Progress and recovery

Pass one of these task objects to `project_queue`. Start returns a job ID immediately. Keep the ID and leave the MCP process running. One job runs per persistent grant. Polling does not renew the session. The manifest has no fixed photo count cap. Storage, memory and client message limits still apply. Groups of up to 16 run sequentially, one photo at a time.

| Example task | Action |
|---|---|
| `{"action":"start","all":true}` | Start a folder or replace all with a paths array |
| `{"action":"status"}` | Latest job state, total, counts, current index and up to 32 items. Optionally supply job and use nextOffset as offset |
| `{"action":"pause","job":"…"}` | Pause at a photo boundary. Wait for the worker to release the job |
| `{"action":"resume","job":"…"}` | After pause or process restart, verify completed receipts, originals and outputs before continuing pending work |
| `{"action":"retry","job":"…"}` | After input repair, retry safe failures and process outstanding pending items |
| `{"action":"cancel","job":"…"}` | Stop at a safe boundary. Existing copies, edits and exports remain |

Within a job, done items are never repeated. Repair unreadable failed inputs before retrying. A review item can indicate an ambiguous write, changed source or failed verification. Look up its op with get_operation and inspect the catalog and output before taking action. Never blindly replay. After reviewing an attention job, cancel to start a separate list. A new job processes selected files again and uses a separate subfolder for name collisions. Avoid manual selection changes or concurrent editing workflows.

## Scope

From the native preview luminance distribution the queue adjusts exposure, shadows, highlights and contrast relative to the working copy. It reads settings back and compares the two previews. Inspect checks for possible quality regressions. The queue uses no external model. Use individual tools for custom styles, HDR, AI masks and denoise. Exports retain capture metadata.

Stay in Library. The queue does not switch to Develop or synthesize input. Cold launch can briefly activate once and system dialogs can interrupt. Closing the MCP process stops processing. Request resume after reconnecting. Revoking trust disables the original grant. The local service stores paths, digests, operation IDs and results in queue-*.sqlite, separate from the Lightroom catalog. Keep these files private.
