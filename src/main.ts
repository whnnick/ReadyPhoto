import { serverInfo } from "./brand.js"
import { macServer } from "./mac.js"
import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'
import { authorize,trust } from './trust.js'
import { projectFolder,sourceBytes,workspace } from './session.js'
import { check,probe } from './bridge.js'
import { previewInput } from './preview.js'
import { aiInput, applyInput, copyInput, maskInput } from './edits.js'

process.once('SIGTERM', () => process.exit(143))
process.once('SIGINT', () => process.exit(130))

if(process.platform==='darwin' && ['--trust-project','--verify-project'].includes(process.argv[2])) {
  const [, ,action,folder,catalog,path,hash,id]=process.argv
  try {
    check(workspace,action==='--trust-project')
    if(action==='--trust-project' && process.argv.length===5) authorize(workspace,folder,catalog)
    else if(action==='--verify-project' && id && projectFolder(folder,path) && trust(workspace,folder,catalog)===id)
      sourceBytes({path,hash})
    else throw Error()
  } catch {process.exit(1)}
  process.exit(0)
}

const mode = process.argv.length===3 ? process.argv[2] : ''
const writes = mode==='--lab-write' || mode==='--lab-write-preview'
const masks = mode==='--lab-masks'
const ai = mode==='--lab-ai'
const previews = ai || masks || mode==='--lab-preview' || mode==='--lab-write-preview'
const exporting = mode==='--lab-export'
const status = ai ? 'ai' : masks ? 'masks' : exporting ? 'exports' : previews ? (writes?'both':'previews') : (writes?'capabilities':'status')
function response(data: object) {
  return {content:[{type:'text' as const, text:JSON.stringify(data)}]}
}

serveStdio(() => {
  if (["--session","--session-edit","--session-images"].includes(mode)) return macServer(mode)
  const server = new McpServer(serverInfo)
  server.registerTool('get_status', {
    description:'Probe the isolated ReadyPhoto M0 test catalog. Never starts Lightroom.',
    inputSchema:z.strictObject({}),
    annotations:{readOnlyHint:true, openWorldHint:false}
  }, async () => response(await probe(undefined,undefined,status)))
  server.registerTool('get_selection', {
    description:'Inspect one isolated lab selection and six Develop values. No file paths or edits.',
    inputSchema:z.strictObject({}),
    annotations:{readOnlyHint:true, openWorldHint:false}
  }, async () => response(await probe(undefined,undefined,'selection')))
  if (exporting) server.registerTool('export_photos', {
    description:'Export one selected lab virtual copy as a full-size sRGB JPEG under lab exports. Retains capture metadata. Retry with the same operation ID.',
    inputSchema:copyInput,
    annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  }, async args => response(await probe(undefined,30000,{...args,export:true})))
  if (previews) server.registerTool('render_preview', {
    description:'Send a fresh Lightroom sRGB image of the selected lab revision to the client. May share pixels with its model.',
    inputSchema:previewInput,
    annotations:{readOnlyHint:true, openWorldHint:false}
  }, async args => {
    const result = await probe(undefined,30000,args)
    if (!('image' in result) || !Buffer.isBuffer(result.image)) return response(result)
    const {image,...metadata} = result
    return {content:[...response(metadata).content,{type:'image' as const,mimeType:'image/png',data:image.toString('base64')}]}
  })
  if (writes || masks || ai) {
    const annotations = {readOnlyHint:false, destructiveHint:false, idempotentHint:true, openWorldHint:false}
    server.registerTool('create_virtual_copy', {
      description:'Create and select one virtual copy of lab fixture a. Use the current photo ID and revision.',
      inputSchema:copyInput, annotations
    }, async args => response(await probe(undefined,undefined,args)))
    if (ai) server.registerTool('apply_lab_ai_mask', {
      description:'Switch to Develop on a new lab copy. Create one subject, sky or background AI mask, or set its local exposure slider to -1 by AI mask ID. Do not interact while running.',
      inputSchema:aiInput,annotations:{...annotations,destructiveHint:true}
    }, async args => response(await probe(undefined,30000,args)))
    if (masks) server.registerTool('apply_lab_mask', {
      description:'Append a fixed radial, linear or combined lab mask by kind, or update one by its 32-character mask ID from get_selection. Raw local exposure, not EV. New session copies only.',
      inputSchema:maskInput,annotations:{...annotations,destructiveHint:true}
    }, async args => response(await probe(undefined,undefined,args)))
    if (writes) server.registerTool('apply_develop_settings', {
      description:'Apply absolute values only to a new lab copy from this session. Exposure in EV. Reuse the operation ID on retry.',
      inputSchema:applyInput, annotations:{...annotations,destructiveHint:true}
    }, async args => response(await probe(undefined,undefined,args)))
  }
  return server
})
