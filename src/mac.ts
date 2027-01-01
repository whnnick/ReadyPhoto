import {answer,decision,review} from './refine.js'
import {queue,queueInput} from './queue.js'
import {presetWire} from './preset.js'
import {groups,groupInput,presets,presetInput,recordFailure,failures,failureInput} from './workflow.js'
import { resumeInput,remaining,compare,comparison,filters,inventory } from './studio.js'
import { trust } from './trust.js'
import { controllerInput,creativeInput,deriveInput } from './edits.js'
import { watchApprovals } from "./background.js"
import { serverInfo } from "./brand.js"
import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { basename } from 'node:path'
import { check, probe } from './bridge.js'
import { session, current, running, workspace, sourceBytes, projectFolder } from './session.js'
import { operationStatus, type Delivery, copyInput, gradientInput, applyInput, type Edit } from './edits.js'
import { inspectSource } from './range.js'
import { previewInput, type Preview } from './preview.js'
import { requestProject } from './project.js'

const response=(value:object)=>({content:[{type:'text' as const,text:JSON.stringify(value)}]})
const reads=['get_status','get_selected_photos','get_develop_settings']

export function macServer(mode:string) {
  const images=mode==='--session-images'
  const editing=images || mode==='--session-edit'
  const project=editing?process.env.READYPHOTO_PROJECT:undefined
  const writes=['create_ai_mask','apply_creative','apply_gradient','create_virtual_copy','apply_develop_settings','export_photos',...(images?['render_preview','compare_previews']:[]),...(project?['project_queue','apply_native_develop','list_project_photos','resume_project_batch','apply_develop_panel','personal_presets','group_project_photos','project_failures',...(images?['compare_project_previews','refine_photo']:[])]:[])]
  const server=new McpServer(serverInfo)
  const annotations={readOnlyHint:true,openWorldHint:false}
  check(workspace,true)
  watchApprovals()
  async function read(status:boolean,target?:{photo_id:string,expected_revision:string}) {
    try {
      check(workspace)
      if(running()===false) return {status:'HOST_NOT_RUNNING'}
      const grant=session()
      if(!('scope' in grant)) return grant
      const result=await probe(workspace,12000,status?'status':'selection',grant)
      current(grant)
      if(result.status==='DISCONNECTED') return {status:'PLUGIN_DISCONNECTED'}
      if(result.status==='CONNECTED') return {...result,catalog:grant.scope,catalogName:basename(grant.catalog),batch:grant.batch,capabilities:[...reads,...(editing?['get_operation']:[]),...(editing && grant.write?writes:[])]}
      if(result.status!=='SINGLE' || !('photoId' in result) || !('revision' in result)) return result
      if(target && result.photoId!==target.photo_id) return {status:'TARGET_CHANGED'}
      if(target && result.revision!==target.expected_revision) return {status:'STALE_REVISION'}
      const info=await inspectSource(sourceBytes(grant),!!grant.trustId,grant.path)
      current(grant)
      if(!info.size) return {status:info.status}
      return {...result,source:undefined,catalog:grant.scope,catalogName:basename(grant.catalog),
        fileName:basename(grant.path),format:info.format??"jpeg",raw:!!info.raw,depth:info.depth,gainMap:!!info.gainMap,trustedProject:!!grant.trustId,projectPhoto:!!grant.project,batch:grant.batch,...info.size,online:true,
        ...(info.status==='OK'?{}:{availability:info.status})}
    } catch(e) {
      return {status:e instanceof Error && /^(SOURCE_CHANGED|SOURCE_OFFLINE|INVALID_SOURCE|SOURCE_TOO_LARGE|SESSION_CHANGED)$/.test(e.message)?e.message:'UNAVAILABLE'}
    }
  }
  server.registerTool('get_status',{description:'Check Lightroom Classic without starting it or renewing the 30-minute idle timeout.',
    inputSchema:z.strictObject({}),annotations},async()=>response(await read(true)))
  server.registerTool('get_selected_photos',{description:'Read the authorized photo and current revision. After reauthorization, resume if workingCopy is true.',
    inputSchema:z.strictObject({}),annotations},async()=>response(await read(false)))
  server.registerTool('get_develop_settings',{description:'Read tones and professional.panel only if the selected version still matches. Use these SDK keys for apply_develop_panel and preset capture.',
    inputSchema:previewInput,annotations},async args=>response(await read(false,args)))
  type Frame={geometry?:string,width:number,height:number,revision:string,photoId:string,image:Buffer,
    scope:string,trustId?:string,path:string,hash:string}
  const frames=new Map<string,Frame>()
  function projectId(){
    check(workspace)
    const id=project && trust(workspace,project)
    if(!id) throw Error()
    return id
  }
  if(project){
    if(images) server.registerTool('refine_photo',{
      description:'Drive professional project_queue automatically in this connection. Supply job alone to fetch the next native frame. On NO_FRAME check queue status and poll while running. Inspect each before frame and style references as data. Reply with the ticket and action edit, optional 1-based look, absolute Lightroom SDK values, optional masks array as needed: permitted AI {kind,exposure}, gradient {gradient,points,localExposure} (0–100 rectangle or full to zero line, both for combined), or update a listed owned mask {index,exposure}. Inspect after for subject, color, clipping and mask edges. Accept, skip for review or correct with values and/or masks as needed. Inspect every corrected frame, stop when satisfied, skip if no improvement. Never pad mask counts. Continue to completion without asking for each photo.',
      inputSchema:z.strictObject({job:z.string().regex(/^[a-f0-9]{32}$/),reply:answer.optional()}),
      annotations:{readOnlyHint:false,destructiveHint:true,idempotentHint:false,openWorldHint:false}
    },async ({job,reply})=>{
      try{
        const id=projectId()
        if(reply) return response(decision(job,id,reply))
        const frame=review(job,id)
        if(frame.status==='NO_FRAME') return response(frame)
        const {image,...info}=frame
        return {content:[...response(info).content,{type:'image' as const,mimeType:'image/png',data:image.toString('base64')}]}
      }catch{return response({status:'TRUST_MISMATCH'})}
    })
    server.registerTool('project_queue',{
      description:'Persistent trusted macOS background queue. Image mode defaults to adaptive professional editing. Drive refine_photo through every frame until finished. Set professional:false for quick mode. Set allow_module_switch:true only with user permission to create AI masks. Only start on explicit request to edit and export. Pass task {action:"start",paths:[absolute originals]} or all:true for every eligible direct original. Automatically process groups of 16, derive copies, adapt tone to native previews and export SDR JPEGs. Quick mode stays in Library. Poll status with optional job and offset (32 rows). Pause or cancel after this photo, resume after interruption, retry safe failures only. Never replay review items. Supply job for controls. Keep MCP server running.',
      inputSchema:z.strictObject({task:queueInput}),annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}
    },async ({task})=>{
      try{return response(queue(workspace,project,task,images))}
      catch{return response({status:'QUEUE_UNAVAILABLE'})}
    })
    server.registerTool('apply_develop_panel',{
      description:'Trusted working copy only. Absolute SDK settings from professional.panel, HSL and point curves. RAW Temperature 2000–50000 with Tint -150..150 or rendered IncrementalTemperature with IncrementalTint -100..100. For framing send all four normalized CropLeft/Top/Right/Bottom. Verify the revision, read back settings and render. Never assume a failed write rolled back.',
      inputSchema:copyInput.extend({values:z.record(z.string(),z.union([z.number(),z.array(z.number()).max(64)]))}),
      annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false}
    },async ({values,...pin},{mcpReq:{signal}})=>{
      const grant=session()
      if(!('scope' in grant) || !grant.trustId || grant.project!==project) return response({status:'TRUST_MISMATCH'})
      let wire
      try{wire=presetWire(values)}catch{return response({status:'INVALID_SETTINGS'})}
      return dispatch({...pin,presetWire:wire},grant.scope,signal)
    })
    server.registerTool('personal_presets',{
      description:'Trusted ReadyPhoto presets. Capture selected SDK fields from a pinned revision as an immutable reference or restore point. Use inspect with file to review supported values and unsupported XMP fields without saving. Save specified settings from get_selected_photos.develop, import a direct *.readyphoto.json settings object or supported global settings and point curves from a direct *.xmp. Use xmp with name to return the supported values as RDF/XML without writing a sidecar. Unsupported fields block saving unless explicitly approved via allow_partial, list, or apply to a verified working copy. No overwrite or Lightroom preset library access.',
      inputSchema:z.strictObject({preset:presetInput}),annotations:{readOnlyHint:false,openWorldHint:false}
    },async ({preset},{mcpReq:{signal}})=>{
      try{
        const id=projectId()
        if(preset.action==='capture'){
          const grant=session()
          if(!('scope' in grant)||grant.trustId!==id||grant.project!==project) throw Error()
          const source=await read(false,preset)
          if(!('professional' in source) || !source.professional) return response({status:source.status})
          current(grant)
          const {panel,hsl,curve}=z.object({panel:z.record(z.string(),z.number()),hsl:z.record(z.string(),z.array(z.number()).length(3)),curve:z.array(z.number())}).parse(source.professional)
          const fields:Record<string,number|number[]>={...panel,ToneCurvePV2012:curve}
          for(const [color,values] of Object.entries(hsl)){
            for(const [i,channel] of ['Hue','Saturation','Luminance'].entries())
              fields[channel+'Adjustment'+color[0].toUpperCase()+color.slice(1)]=values[i]
          }
          return response(presets(workspace,project,id,preset,fields))
        }
        const result=presets(workspace,project,id,preset)
        if(projectId()!==id) throw Error()
        if(preset.action!=='apply') return response(result)
        const grant=session()
        if(!('scope' in grant)||grant.trustId!==id||grant.project!==project) throw Error()
        const {photo_id,expected_revision,operation_id}=preset
        if(result.wire) return dispatch({photo_id,expected_revision,operation_id,presetWire:result.wire},grant.scope,signal)
        return dispatch(applyInput.parse({photo_id,expected_revision,operation_id,settings:result.settings}),grant.scope,signal)
      }catch(e){return response({status:(e as NodeJS.ErrnoException)?.code==='EEXIST'?'PRESET_EXISTS':'PRESET_UNAVAILABLE'})}
    })
    server.registerTool('group_project_photos',{
      description:'Group 2–24 explicit direct photo filenames by measured SDR brightness and color cast. Packaged macOS uses local Vision subject suggestions unless supplied by the client. Check labels and correct misclassification. Does not import or edit.',
      inputSchema:groupInput,annotations
    },async ({files})=>{
      try{
        const id=projectId()
        const grouped=await groups(project,files)
        if(projectId()!==id) throw Error()
        return response(grouped)
      }catch{return response({status:'GROUP_UNAVAILABLE'})}
    })
    server.registerTool('project_failures',{
      description:'List unresolved trusted project failures newest first. Dismiss one id only after review. Check get_operation before resuming. Never replays writes.',
      inputSchema:failureInput,annotations:{readOnlyHint:false,destructiveHint:true,openWorldHint:false}
    },async args=>{
      try{return response(failures(workspace,projectId(),args))}
      catch{return response({status:'FAILURES_UNAVAILABLE'})}
    })
    if(images) server.registerTool('compare_project_previews',{
      description:'Compare 2–3 distinct trusted project sources rendered in this process. Supply revision and matched normalized points per image, same count and order. Checks original hashes. Ordered SDR previews and RGB samples, no automatic registration.',
      inputSchema:z.strictObject({photos:z.array(z.strictObject({revision:previewInput.shape.expected_revision,points:comparison.shape.points})).min(2).max(3)}),annotations
    },async ({photos})=>{
      try{
        const id=projectId(),grant=session()
        if(!('scope' in grant)||grant.trustId!==id||grant.project!==project) throw Error()
        const selected=photos.map(({revision})=>frames.get(revision)!)
        if(new Set(selected.map(f=>f.path)).size!==photos.length) throw Error()
        const samples=[]
        for(const [i,f] of selected.entries()){
          const points=photos[i].points
          if(f.trustId!==id||!projectFolder(project,f.path)||points.length!==photos[0].points.length) throw Error()
          sourceBytes(f)
          const [sample]=await compare([f],points)
          samples.push({...sample,file:basename(f.path),points})
        }
        current(grant)
        return {content:[...response({status:'COMPARED',samples}).content,...selected.map(f=>({type:'image' as const,mimeType:'image/png',data:f.image.toString('base64')}))]}
      }catch{return response({status:'PREVIEW_MISMATCH'})}
    })
  }
  if(images) server.registerTool('compare_previews',{
    description:'Compare up to three recently rendered revisions in this session for the same uncropped source. Points use 0–1 from top left. Optional radius 1–32 preview pixels reports patch mean RGB, delta and percent with any channel changing by 8+ vs first. Sample cheeks and both sides of mask edges. Returns sRGB samples, preview pixel counts with any channel at 0 or 255, and ordered previews. Check reviewAgainstFirst for deterioration. Not sensor clipping.',
    inputSchema:comparison,annotations},async ({revisions,points,radius})=>{
    try {
      const grant=session()
      if(!('scope' in grant)) throw Error()
      sourceBytes(grant)
      const selected=revisions.map(r=>frames.get(r)!)
      if(selected.some(f=>f.scope!==grant.scope)) throw Error()
      const samples=await compare(selected,points,radius)
      current(grant)
      return {content:[...response({status:'COMPARED',points,samples}).content,...selected.map(f=>({type:'image' as const,mimeType:'image/png',data:f.image.toString('base64')}))]}
    } catch {return response({status:'PREVIEW_MISMATCH'})}
  })
  if(editing && project) server.registerTool('list_project_photos',{
    description:'Only on explicit folder request. List trusted direct JPEG, HEIC and supported RAW files excluding outputs. Page by nextOffset. Use open_project_batch on chosen names in groups of up to sixteen.',
    inputSchema:filters,annotations},async args=>{
    try {
      check(workspace)
      const id=trust(workspace,project)
      if(!id) throw Error()
      const page=await inventory(project,args)
      if(trust(workspace,project)!==id) throw Error()
      return response({status:'LISTED',...page})
    } catch {return response({status:'TRUST_MISMATCH'})}
  })
  function failed(id:string,paths:string[],task:string,status:string,op?:string){
    try{
      if(projectId()!==id || paths.some(p=>!projectFolder(project,p))) throw Error()
      return {failureId:recordFailure(workspace,id,paths,task,status,op)}
    }catch{return {failureRecorded:false}}
  }
  async function open(paths:string|string[]){
    const id=(()=>{try{return projectId()}catch{return undefined}})()
    const result=await requestProject(workspace,project!,paths)
    if(!id || ['PROJECT_READY','PROJECT_PENDING','CONFIRM_IN_LIGHTROOM'].includes(result.status)) return response(result)
    return response({...result,...failed(id,typeof paths==='string'?[paths]:paths,'open',result.status)})
  }
  async function execute(args:Edit|Preview|Delivery,{mcpReq:{signal}}:{mcpReq:{signal:AbortSignal}}) {
    return dispatch(args,undefined,signal)
  }
  async function dispatch(args:Edit|Preview|Delivery,requiredScope?:string,signal?:AbortSignal) {
    let report=response
    try {
      check(workspace)
      const grant=session()
      if(!('scope' in grant)) return response(grant)
      if(requiredScope && grant.scope!==requiredScope) return response({status:'SESSION_CHANGED'})
      const id=grant.trustId
      if(project && id && grant.project===project){
        report=value=>{
          if(!('status' in value)||typeof value.status!=='string'||['CREATED','APPLIED','EXPORTED','RENDERED'].includes(value.status)) return response(value)
          const task='presetWire' in args?'preset':'adjustment' in args?args.adjustment.type:'export' in args?'export':'settings' in args?'develop':
            'action' in args?args.action.type:'ai' in args?'ai':'gradient' in args?'gradient':'operation_id' in args?'copy':'preview'
          return response({...value,...failed(id,[grant.path],task,value.status,'operation_id' in args?args.operation_id:undefined)})
        }
      }
      if(!grant.write) return report({status:'EDIT_DISABLED'})
      if(running()===false) return report({status:'HOST_NOT_RUNNING'})
      if(('adjustment' in args && args.adjustment.type==='hdr') || ('hdr' in args && args.hdr)) {
        const info=await inspectSource(sourceBytes(grant),!!grant.trustId,grant.path)
        if(!grant.trustId || !(info.gainMap||info.raw)) return report({status:'UNSUPPORTED_HDR'})
      }
      if('action' in args && (!grant.trustId || !project || grant.project!==project)) return report({status:'TRUST_MISMATCH'})
      const render='action' in args || 'ai' in args || 'export' in args || !('operation_id' in args)
      const result=await probe(workspace,render?45000:20000,args,grant,signal)
      if('image' in result && Buffer.isBuffer(result.image) && 'revision' in result &&
          'width' in result && 'height' in result && 'photoId' in result) {
        for(const [key,f] of frames){
          if(f.scope!==grant.scope && (!grant.trustId || grant.trustId!==f.trustId)) frames.delete(key)
        }
        if(typeof result.revision!=="string"||typeof result.photoId!=="string"||typeof result.width!=="number"||typeof result.height!=="number") throw Error()
        frames.set(result.revision,{scope:grant.scope,trustId:grant.trustId,path:grant.path,hash:grant.hash,geometry:"geometry" in result && typeof result.geometry==="string"?result.geometry:undefined,revision:result.revision,photoId:result.photoId,width:result.width,height:result.height,image:result.image})
        if(frames.size>3) frames.delete(frames.keys().next().value!)
        const {image,...info}=result
        return {content:[...response(info).content,{type:'image' as const,mimeType:'image/png',data:image.toString('base64')}]}
      }
      if('adjustment' in args && args.adjustment.type==='hdr' && result.status==='APPLIED' && !('replayed' in result)) {
        const latest=await read(false)
        if('photoId' in latest && latest.photoId===args.photo_id && 'professional' in latest && latest.professional && typeof latest.professional==="object" && "hdr" in latest.professional && latest.professional.hdr)
          return report({...result,readback:latest,revision:latest.revision})
        return report({status:'VERIFY_FAILED',needsReview:true})
      }
      if(result.status==='DISCONNECTED') return report({status:'PLUGIN_DISCONNECTED'})
      if(result.status==='OUTSIDE_LAB') return report({status:'TARGET_CHANGED'})
      if('catalog' in result) return report({...result,catalog:grant.scope,source:undefined})
      return report(result)
    } catch {return report({status:'UNKNOWN',needsReview:true})}
  }
  if(editing) {
    if(project) server.registerTool('open_project_photo',{
      description:'On explicit request only, open Lightroom Classic if needed and propose one absolute photo path (JPEG, or trusted HEIC/RAW) directly inside the configured project. Trusted projects open automatically. Only CONFIRM_IN_LIGHTROOM requires approval. Check projectPhoto and fileName before deriving a copy. Project exports use the source folder.',
      inputSchema:z.strictObject({path:z.string().min(1).max(2048)}),
      annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}
    },async ({path})=>open(path))
    if(project) {
      server.registerTool('apply_native_develop',{
        description:'Explicit permission only. Switches to Develop temporarily and may affect focus. Trusted owned copy only. Use auto for Auto Tone, wb for Auto White Balance, denoise for eligible RAW or blur for Lens Blur. Check revision and native preview afterward. Never retry uncertain results automatically.',
        inputSchema:controllerInput,annotations:{readOnlyHint:false,destructiveHint:true,idempotentHint:true,openWorldHint:false}
      },execute)
      server.registerTool('open_project_batch',{
        description:'Open 2–16 trusted files automatically or request one Library approval for 2–8 ordered absolute project photo paths. Process each separately. Read the selection after confirmation and after each advance.',
        inputSchema:z.strictObject({paths:z.array(z.string().min(1).max(2048)).min(2).max(16)}),
        annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}
      },async ({paths})=>open(paths))
      server.registerTool('resume_project_batch',{
        description:'Resume only a trusted ordered photo list after pausing between files. Supply the original absolute paths and the completed prefix of SDR export operation IDs. Checks originals and outputs. Never replay unfinished edits.',
        inputSchema:resumeInput,annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}
      },async args=>{
        try {
          check(workspace)
          const id=trust(workspace,project)
          if(!id) throw Error()
          const rest=remaining(workspace,project,id,args)
          if(trust(workspace,project)!==id) throw Error()
          return response(rest.length?await requestProject(workspace,project,rest):{status:'BATCH_COMPLETE'})
        } catch {return response({status:'RESUME_REVIEW_REQUIRED'})}
      })
      server.registerTool('next_project_photo',{
        description:'Advance once within the approved batch. Pass catalog from the current selection as expected_scope. Finish edits and exports first. Check selection on uncertain outcomes.',
        inputSchema:z.strictObject({expected_scope:z.string().regex(/^[a-f0-9]{64}$/)}),
        annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false}
      },async ({expected_scope},{mcpReq:{signal}})=>{
        check(workspace)
        const grant=session()
        if(!('scope' in grant)) return response(grant)
        if(!grant.batch || grant.scope!==expected_scope) return response({status:'SESSION_CHANGED'})
        if(grant.batch.index===grant.batch.total) return response({status:'BATCH_COMPLETE'})
        const result=await probe(workspace,20000,'next',grant,signal)
        if(result.status!=='ADVANCED') return response(result)
        return response(await read(false))
      })
    }
    const mutation={readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false}
    server.registerTool('get_operation',{description:'Check an operation before retrying. UNKNOWN requires manual review. No photo access.',
      inputSchema:copyInput.pick({operation_id:true}),annotations},async args=>{
      try {check(workspace);return response(operationStatus(workspace,args.operation_id))}
      catch {return response({status:'UNKNOWN',needsReview:true})}
    })
    server.registerTool('export_photos',{description:'Export only the selected verified working copy to the local output root. Retains capture metadata.',
      inputSchema:copyInput.extend({hdr:z.boolean().optional()}),annotations:mutation},async (args,extra)=>execute({...args,export:true},extra))
    server.registerTool('create_ai_mask',{description:'Only when explicitly requested. Temporarily switches Lightroom to Develop. Generate a subject, sky or background mask on a working copy. Inspect the result before changing local exposure.',
      inputSchema:copyInput.extend({ai:z.enum(['subject','sky','background']),allow_module_switch:z.literal(true)}),
      annotations:{...mutation,destructiveHint:true}},execute)
    server.registerTool('apply_creative',{description:'Working copy only. Five curve outputs at 0/64/128/192/255, one absolute HSL triplet, built-in look, rename a 1-based mask group (unique name up to 18 UTF-8 bytes), set exposure via named or 1-based mask, use detail on one active group for absolute texture, clarity, saturation or contrast, light for local highlights, shadows, whites or blacks (-100 to 100), enable HDR on a trusted RAW or gain-map source, or add to ReadyPhoto collection by key. Read back before continuing.',
      inputSchema:creativeInput,annotations:mutation},execute)
    if(images) server.registerTool('render_preview',{description:'Return native sRGB preview pixels to the client and potentially its model. Check quality.review, luma percentiles and 3x3 regions before finalizing. Preview diagnostics do not measure HDR headroom.',
      inputSchema:previewInput,annotations},execute)
    server.registerTool('create_virtual_copy',{description:'Derive and select a new working copy. Optionally pass from_version from the trusted master professional.variants list. Supply a unique operation ID.',
      inputSchema:deriveInput.partial({from_version:true}),annotations:mutation},execute)
    server.registerTool('apply_gradient',{description:'Add a radial, linear or combined mask to a verified copy, or change exposure by its returned mask ID. Integer percentages in Lightroom image coordinates: radial [left,top,right,bottom], linear [fullX,fullY,zeroX,zeroY], combined both in that order. New radial masks also accept feather 0–100 and angle -90 to 90 degrees. Omit geometry for an ID. Read get_selected_photos for gradients. Verify the result by rendering.',
      inputSchema:gradientInput,annotations:{...mutation,destructiveHint:true}},execute)
    server.registerTool('apply_develop_settings',{description:'Set absolute tones only on a verified new or resumed working copy. Read the revision first.',
      inputSchema:applyInput,annotations:{...mutation,destructiveHint:true}},execute)
  }
  return server
}
