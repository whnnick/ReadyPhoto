import { digest,current, sourceBytes, type Grant } from './session.js'
import { hasGainMap, inspectSource } from './range.js'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { linkSync, lstatSync, mkdirSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Socket } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { deliver, exportReceipt, outputDir } from './export.js'
import { readPreview, type Preview } from './preview.js'
import { colors,checkFixture, command, journal, type Delivery, type Edit } from './edits.js'

import {panelKey} from './preset.js'
export const version = '1.0.0'
export const lab = join(homedir(), '.readyphoto-m0')

export function check(root: string, create = false) {
  if (process.platform === 'win32') {
    const script = `
      $ErrorActionPreference = 'Stop'
      $p = $env:RP_LAB
      $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
      if ($env:RP_CREATE -eq 'yes' -and !(Test-Path -LiteralPath $p)) {
        $acl = New-Object Security.AccessControl.DirectorySecurity
        $acl.SetAccessRuleProtection($true,$false)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
          $sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
        [IO.Directory]::CreateDirectory($p,$acl) | Out-Null
      }
      $d = Get-Item -LiteralPath $p -Force
      if (!$d.PSIsContainer -or ($d.Attributes -band [IO.FileAttributes]::ReparsePoint)) {exit 1}
      $acl = Get-Acl -LiteralPath $p
      if (!$acl.AreAccessRulesProtected -or $acl.GetOwner($sid.GetType()) -ne $sid) {exit 1}
      foreach($r in $acl.GetAccessRules($true,$true,$sid.GetType())) {
        if ($r.IdentityReference -ne $sid) {exit 1}
      }`
    execFileSync(join(process.env.SystemRoot!, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
      ['-NoProfile','-NonInteractive','-Command',script], {stdio:'ignore', timeout:5000,
        env:{...process.env, RP_LAB:root, RP_CREATE:create?'yes':'no'}})
    return
  }
  if (create) mkdirSync(root, {mode:0o700, recursive:true})
  const stat = lstatSync(root)
  if (!stat.isDirectory() || stat.uid !== process.getuid!() || (stat.mode & 0o077)) throw Error()
  if (process.platform === 'darwin' &&
      execFileSync('/bin/ls',['-lde',root],{encoding:'utf8'}).includes(' allow ')) throw Error()
}

export function prepare(root = lab) {
  check(root, true)
  const dir = join(root,'test')
  mkdirSync(dir,{recursive:true,mode:0o700})
  if (!lstatSync(dir).isDirectory()) throw Error()
}

function verify(key: string, body: string, tag: string) {
  const expected = createHmac('sha256', key).update(body).digest()
  if (!/^[a-f0-9]{64}$/.test(tag) || !timingSafeEqual(expected, Buffer.from(tag,'hex'))) throw Error()
}

type Operation = 'next' | 'status' | 'selection' | 'capabilities' | 'previews' | 'both' | 'exports' | 'masks' | 'ai' | Delivery | Edit | Preview

function parseSelection(payload: string) {
  if (['NEEDS_INTERACTION','UNSUPPORTED_PROCESS','UNSUPPORTED_HDR','SOURCE_OFFLINE','UNSUPPORTED_CROP','READ_ONLY_TARGET','NO_SELECTION','OUTSIDE_LAB','SELECTION_CHANGED','UNAVAILABLE'].includes(payload))
    return {status:payload}
  const multiple = /^MULTIPLE ([1-9]\d{0,8})$/.exec(payload)
  if (multiple && +multiple[1] > 1) return {status:'MULTIPLE', count:+multiple[1]}
  const [state, source, photoId, masterId, ...values] = payload.split(' ')
  const versions=values.indexOf('VERSIONS')
  const variants=[]
  if(versions!==-1){
    const fields=values.splice(versions).slice(1)
    if(fields.length%2||fields.length>32) throw Error()
    for(let i=0;i<fields.length;i+=2){
      if(!/^[1-9][0-9]{0,18}$/.test(fields[i])||!/^[a-f0-9]{32}$/.test(fields[i+1])) throw Error()
      variants.push({id:fields[i],key:fields[i+1]})
    }
  }
  const pro=values.indexOf('PRO')
  let professional
  if(pro!==-1) {
    const panel:Record<string,number>={}
    const pos=values.indexOf('PANEL')
    if(pos>=0){
      const pairs=values.splice(pos).slice(1)
      if(pairs.length%2 || pairs.length>256) throw Error()
      for(let i=0;i<pairs.length;i+=2){
        const key=pairs[i],v=Number(pairs[i+1])
        if(!panelKey(key)||key in panel||!Number.isFinite(v)) throw Error()
        panel[key]=v
      }
    }
    const sliderIndex=values.indexOf('SLIDERS')
    const sliders=sliderIndex<0?[]:values.splice(sliderIndex).slice(1)
    if(sliders.length%9||sliders.length>576||sliders.some(v=>!/^[-]?\d{1,3}$/.test(v))) throw Error()
    const at=values.indexOf('NAMES')
    const names=at<0?[]:values.splice(at).slice(1).map(encoded=>{
      if(encoded==='x') return null
      if(!/^n(?:[a-f0-9]{2}){0,36}$/.test(encoded)) throw Error()
      return Buffer.from(encoded.slice(1),'hex').toString('utf8')
    })
    const parts=values.splice(pro).slice(1)
    if(parts.length<29 || parts.length>230 || parts.some(x=>!/^[-0-9.]+$/.test(x)||!Number.isFinite(+x))) throw Error()
    const [hdr,texture,clarity,vibrance,count,...rest]=parts.map(Number)
    if(![0,1].includes(hdr)||!Number.isInteger(count)||count<0||count>64||rest.length<24+count) throw Error()
    const curve=rest.splice(0,count)
    const hsl=Object.fromEntries(colors.map(k=>[k,rest.splice(0,3)]))
    if(rest.length%2 || rest.length>128 || (at>=0 && rest.length!==names.length*2)) throw Error()
    const groups=[]
    while(rest.length) {
      const [kind,exposure]=rest.splice(0,2)
      groups.push({index:groups.length+1,name:names[groups.length],kind:['other','radial','linear','combined','ai'][kind],exposure})
    }
    while(sliders.length){
      const [i,texture,clarity,saturation,contrast,highlights,shadows,whites,blacks]=sliders.splice(0,9).map(Number)
      if(!groups[i-1]) throw Error()
      Object.assign(groups[i-1],{texture,clarity,saturation,contrast,highlights,shadows,whites,blacks})
    }
    professional={panel,variants,texture,clarity,vibrance,hdr:hdr===1,curve,hsl,groups}
  }
  const local=values.indexOf('LOCAL')
  const gradients:{kind:string,maskId:string,localExposure:number}[]=[]
  if(local!==-1) {
    const parts=values.splice(local).slice(1)
    if(local!==11 || parts.length%3 || parts.length>72) throw Error()
    for(let i=0;i<parts.length;i+=3) {
      const [kind,maskId,ev]=parts.slice(i,i+3)
      if(!['linear','radial','combined'].includes(kind) || !/^[a-f0-9]{32}$/.test(maskId) ||
        !/^-?[0-9]{1,3}$/.test(ev) || Math.abs(+ev)>200) throw Error()
      gradients.push({kind,maskId,localExposure:+ev/100})
    }
  }
  const detail = values.indexOf('DETAIL')
  let info:{workingCopy?:boolean,maskCount?:number,availability?:string}={}
  if(detail!==-1) {
    const [,role,count,state,...extra]=values.splice(detail)
    if(detail!==7 || extra.length || !['SOURCE','WORK'].includes(role) || !/^\d{1,6}$/.test(count) ||
      !['OK','UNSUPPORTED_CROP','UNSUPPORTED_HDR','UNSUPPORTED_PROCESS','SOURCE_OFFLINE','NEEDS_INTERACTION'].includes(state)) throw Error()
    info={workingCopy:role==='WORK',maskCount:+count,availability:state}
  }
  const index = values.indexOf('MASKS')
  const masks: {kind:string,maskId:string,localExposure:number}[] = []
  if (index!==-1) {
    const fields = values.splice(index).slice(1)
    if (index!==7 || fields.length%3 || fields.length>12) throw Error()
    for (let i=0;i<fields.length;i+=3) {
      const [kind,maskId,value] = fields.slice(i,i+3)
      const ai = ['subject','sky','background'].includes(kind)
      if ((ai ? i!==9 : !['radial','linear','combined'].includes(kind)) || !/^[a-f0-9]{32}$/.test(maskId) ||
          !(ai?['0','-0.25']:['-0.25','0.25']).includes(value) || masks.some(m=>m.kind===kind || m.maskId===maskId)) throw Error()
      masks.push({kind,maskId,localExposure:Number(value)})
    }
  }
  const revision = values.length===7 ? values.pop() : undefined
  if (revision!==undefined && !/^[a-f0-9]{64}$/.test(revision)) throw Error()
  if (state!=='SINGLE' || !/^[ab]$/.test(source) ||
      ![photoId,masterId].every(id=>/^[1-9]\d{0,18}$/.test(id)) ||
      values.length!==6 || !values.every(v=>/^-?\d{1,3}(?:\.\d{1,16})?$/.test(v))) throw Error()
  const [exposure,contrast,highlights,shadows,whites,blacks] = values.map(Number)
  return {...info,...(professional?{professional}:{}),...(local!==-1?{gradients}:{}),status:state,catalog:'M0_TEST',source,photoId,masterId,revision,masks:index===-1?undefined:masks,virtualCopy:photoId!==masterId,
    develop:{exposure,contrast,highlights,shadows,whites,blacks}}
}

function parseEdit(payload: string, edit: Edit) {
  if (['UNKNOWN','VERIFY_FAILED','EDIT_DISABLED','EXPIRED','INVALID_SETTINGS','TARGET_CHANGED',
    'READ_ONLY_TARGET','STALE_REVISION','OPERATION_CONFLICT'].includes(payload)) return {status:payload}
  const match = /^(CREATED|APPLIED) ([1-9]\d{0,18}) (SINGLE .+)$/.exec(payload)
  if (!match) {
    const result = parseSelection(payload)
    if (result.status==='SINGLE') throw Error()
    return result
  }
  const [,status,sourcePhotoId,text] = match
  const [selection,before,...extra] = text.split(' BEFORE ')
  if(extra.length || (before!==undefined && !('settings' in edit))) throw Error()
  const result = parseSelection(selection)
  if (!('virtualCopy' in result) || !result.virtualCopy || !result.revision || result.source!=='a' || result.photoId===sourcePhotoId) throw Error()
  if ('presetWire' in edit || 'ai' in edit || 'action' in edit || 'mask' in edit || 'gradient' in edit || 'adjustment' in edit) {
    if (status!=='APPLIED' || result.photoId!==edit.photo_id) throw Error()
  } else if ('settings' in edit) {
    if (status!=='APPLIED' || result.photoId!==edit.photo_id || !result.develop) throw Error()
    for (const [k,v] of Object.entries(edit.settings)) {
      if (result.develop[k as keyof typeof result.develop]!==v) throw Error()
    }
  } else if (status!=='CREATED' || sourcePhotoId!==('from_version' in edit?edit.from_version.id:edit.photo_id)) throw Error()
  const changes:Record<string,{before:number,after:number}>={}
  if(before!==undefined && result.develop && 'settings' in edit) {
    const old=before.split(' ')
    if(old.length!==6 || !old.every(v=>/^-?\d{1,3}(?:\.\d{1,16})?$/.test(v))) throw Error()
    Object.entries(result.develop).forEach(([field,value],i)=>{
      if(+old[i]!==value) {
        if(!(field in edit.settings)) throw Error()
        changes[field]={before:+old[i],after:value}
      }
    })
  }
  return {...result,status,sourcePhotoId,operationId:edit.operation_id,...(before===undefined?{}:{changes})}
}

async function exchange(ports: string, id: string, key: string, end: number, operation: Operation, beforeWrite: ()=>void) {
  const match = /^(\d{4,5}) (\d{4,5}) ([a-f0-9]{64})$/.exec(ports)
  if (!match) throw Error()
  const [,rx,tx,tag] = match
  const session = `RP1 ${id} ${end} ${rx} ${tx}`
  verify(key, 'ports '+session, tag)
  if (rx===tx || [rx,tx].some(p=> +p<1024 || +p>65535)) throw Error()
  const input = new Socket()
  const output = new Socket()
  const challenge = randomBytes(16).toString('hex')
  const edit = operation==='next'?'next photo':typeof operation==='object' ?
    ('operation_id' in operation ? command(operation) : 'preview '+operation.photo_id+' '+operation.expected_revision) : undefined
  const request = (edit ?? (operation==='selection'?'selection':'status'))+' '+session+' '+challenge
  const proof = createHmac('sha256',key).update(request).digest('hex')
  let timer: NodeJS.Timeout | undefined
  try {
    return await new Promise<string>((resolve,reject)=>{
      timer = setTimeout(()=>reject(Error('timeout')),end-Date.now())
      for (const socket of [input,output]) {
        socket.once('error',reject)
        socket.once('close',()=>reject(Error('closed')))
      }
      let authenticated = false
      let data = ''
      input.on('data',chunk=>{
        data += chunk.toString('latin1')
        if (data.length>9216) return reject(Error())
        if (!data.includes('\n')) return
        if (!authenticated) {
          if (data.length!==65 || Date.now()>=end) return reject(Error())
          try { verify(key, 'ready '+session+' '+version, data.slice(0,-1)) }
          catch { return reject(Error()) }
          authenticated = true
          data = ''
          const frame = challenge+' '+proof
          if (edit) {
            try { beforeWrite() } catch { return reject(Error()) }
            output.write('!'+frame+' '+edit.padEnd(176)+'\n')
          } else output.write(frame+'\n')
          return
        }
        const result = /^([a-zA-Z0-9_. -]{1,9100}) ([a-f0-9]{64})\n$/.exec(data)
        if (!result || Date.now()>=end) return reject(Error())
        try {
          verify(key, 'reply '+request+' '+version+' '+result[1],result[2])
          resolve(result[1])
        } catch { reject(Error()) }
      })
      // An unpaired listener can stall Lightroom teardown until its accept timeout.
      // Discovery is signed. Keep the command socket silent until the greeting verifies.
      output.connect(+rx,'127.0.0.1')
      input.connect(+tx,'127.0.0.1')
    })
  } finally {
    clearTimeout(timer)
    input.destroy()
    output.destroy()
  }
}

// Both normal cleanup and crash recovery claim the old ID before unlinking.
// A delayed owner must never remove a successor's request.
export function releaseRequest(root:string, owner?:string) {
  const request=join(root,'request')
  const info=lstatSync(request,{throwIfNoEntry:false})
  if(!info || !info.isFile() || info.size>256) return
  const raw=readFileSync(request,'utf8')
  const match=/^([0-9a-f]{32}) (\d{13}) [0-9a-f]{64}(?: [AEP])? [0-9a-f]{64}$/.exec(raw)
  if(!match || (owner ? match[1]!==owner : Number(match[2])+5000>Date.now())) return
  const claim=join(root,match[1]+'.closing')
  mkdirSync(claim,{mode:0o700})
  try {
    if(readFileSync(request,'utf8')===raw) {
      rmSync(request)
      rmSync(join(root,match[1]+'.ports'),{force:true})
    }
  } finally {rmdirSync(claim)}
}

export async function probe(root=lab, timeout=4000, operation: Operation='status', grant?:Grant, signal?:AbortSignal) {
  if(signal?.aborted) return {status:'CANCELLED'}
  let log: {begin():void, finish(result: string):void, close():void} | undefined
  try {
    check(root)
    const validate=()=>{if(grant) {current(grant,root); sourceBytes(grant)} else checkFixture(root)}
    if (typeof operation==='object' && 'operation_id' in operation) {
      const receipt = journal(root,operation,validate,grant?grant.scope+('export' in operation?grant.project??process.env.READYPHOTO_OUTPUT??'':''):undefined)
      if (receipt.cached!==undefined) {
        const cached = 'export' in operation ? exportReceipt(receipt.cached,operation,grant) : parseEdit(receipt.cached, operation)
        return cached.status==='OPERATION_CONFLICT' ? cached : {...cached,replayed:true}
      }
      log = receipt
    }
    if (typeof operation==='object') {
      if(!grant) checkFixture(root)
      const path = join(root,'test','a','sample.jpg')
      if (!grant && lstatSync(path).size>33554432) throw Error()
      const data = grant?sourceBytes(grant):readFileSync(path)
      if(grant) {
        const {status}=await inspectSource(data,!!grant.trustId,grant.path)
        if(status!=='OK') return {status}
      } else {
        const {default:sharp}=await import('sharp')
        const meta=await sharp(data,{limitInputPixels:64000000}).metadata()
        if(meta.format!=='jpeg') throw Error()
        if(hasGainMap(data,meta)) return {status:'UNSUPPORTED_HDR'}
      }
    }
  } catch(e) {
    if(grant) return {status:e instanceof Error && /^(SOURCE_CHANGED|SOURCE_OFFLINE|INVALID_SOURCE|SOURCE_TOO_LARGE|SESSION_CHANGED)$/.test(e.message)?e.message:'INVALID_SOURCE'}
    return {status:'LAB_UNAVAILABLE'}
  }
  let dispatched = false
  const id = randomBytes(16).toString('hex')
  const key = randomBytes(32).toString('hex')
  const preview = typeof operation==='object' && !('operation_id' in operation)
  const ai = typeof operation==='object' && ('ai' in operation || 'action' in operation)
  const exporting = typeof operation==='object' && 'export' in operation
  if(grant && exporting) {
    try {outputDir(root,grant)} catch {return {status:'OUTPUT_UNAVAILABLE'}}
  }
  const folder = join(root,(exporting?'export-':'preview-')+id)
  const presetFile=join(root,'settings-'+id)
  let stagedSettings=false
  let created = false
  const end = Date.now()+timeout
  const request = join(root,'request')
  const ports = join(root,id+'.ports')
  try {
    // Publish complete credentials exclusively. The reader must never see a partial request.
    const staged = join(root,id+'.pending')
    writeFileSync(staged,`${id} ${end} ${key}${ai?' A':exporting?' E':preview?' P':''}${grant?' '+grant.scope:''}`,{flag:'wx',mode:0o600})
    try {
      if(grant) releaseRequest(root)
      linkSync(staged,request)
    } finally {
      rmSync(staged)
    }
  } catch (e) {
    return {status:(e as NodeJS.ErrnoException).code==='EEXIST'?'BUSY':'LAB_UNAVAILABLE'}
  }
  function cleanup() {
    try {
      if(stagedSettings) rmSync(presetFile,{force:true})
      if (created) rmSync(folder,{recursive:true,force:true})
      if(grant) releaseRequest(root,id)
      else {
        rmSync(request)
        rmSync(ports,{force:true})
      }
      return true
    } catch { return false }
  }
  process.once('exit', cleanup)
  try {
    while (Date.now()<end) {
      await delay(40)
      if(signal?.aborted) return {status:'CANCELLED'}
      const info = lstatSync(ports,{throwIfNoEntry:false})
      if (!info || !info.size) continue
      if (!info.isFile() || info.size>128) throw Error()
      if (Date.now()>=end) break
      const host = await exchange(readFileSync(ports,'latin1'),id,key,end,operation,()=>{
        // Past this boundary the host may have mutated the copy. Finish journaling even on cancellation.
        signal?.throwIfAborted()
        if(operation==='next' && grant) {
          current(grant,root)
          sourceBytes(grant)
          dispatched=true
          return
        }
        if (preview || exporting) {
          if(grant) {current(grant,root); sourceBytes(grant)} else checkFixture(root)
          mkdirSync(folder,{mode:0o700})
          created = true
          if (preview) return
        }
        if (!log) throw Error()
        if(typeof operation==='object' && 'presetWire' in operation){
          if(!grant?.trustId) throw Error()
          writeFileSync(presetFile,operation.presetWire,{flag:'wx',mode:0o600})
          stagedSettings=true
        }
        log.begin()
        dispatched = true
      })
      if(operation==='next') return {status:host==='ADVANCED'?'ADVANCED':'UNKNOWN'}
      if (exporting) {
        let receipt = /^MULTIPLE [1-9]\d*$/.test(host) ? 'MULTIPLE' : host
        if (host.startsWith('EXPORT ')) {
          try { receipt = await deliver(root,folder,host,operation,grant) }
          catch { receipt = 'VERIFY_FAILED' }
        } else if (host.startsWith('EXPORTED ')) throw Error()
        const result = exportReceipt(receipt,operation,grant)
        if(grant?.trustId && grant.batch && !operation.hdr && result.status==='EXPORTED' && 'sha256' in result) {
          writeFileSync(join(root,'completed-'+operation.operation_id),
            digest([grant.trustId,grant.path,grant.hash,result.sha256].join('\n')),{flag:'wx',mode:0o600,flush:true})
        }
        log?.finish(receipt)
        return result
      }
      if (preview) {
        if (host.startsWith('PREVIEW ')) {
          const result=await readPreview(folder,host,operation)
          if(grant) {current(grant,root);sourceBytes(grant)}
          return result
        }
        if (['PREVIEW_DISABLED','STALE_REVISION','TARGET_CHANGED','RENDER_FAILED','EDIT_DISABLED'].includes(host))
          return {status:host}
        const rejected = parseSelection(host)
        if (rejected.status==='SINGLE') throw Error()
        return rejected
      }
      if (typeof operation==='object') {
        const result = parseEdit(host,operation)
        log?.finish(host)
        return result
      }
      if (operation==='selection') {
        if(grant && host==='OUTSIDE_LAB') return {status:'TARGET_CHANGED'}
        return parseSelection(host)
      }
      const result = /^(\d{1,3}\.\d{1,3}(?:\.\d{1,3})?)( EDIT)?( PREVIEW)?( EXPORT)?( MASK)?( AI)?$/.exec(host)
      if (!result) throw Error()
      const capabilities = ['get_status','get_selection']
      if ((operation==='capabilities' || operation==='both') && result[2]) capabilities.push('create_virtual_copy','apply_develop_settings')
      if ((operation==='previews' || operation==='both') && result[3]) capabilities.push('render_preview')
      if (operation==='exports' && result[4]) capabilities.push('export_photos')
      if (operation==='masks' && result[5]) capabilities.push('render_preview','create_virtual_copy','apply_lab_mask')
      if (operation==='ai' && result[6]) capabilities.push('render_preview','create_virtual_copy','apply_lab_ai_mask')
      return {status:'CONNECTED', host:result[1], plugin:version, protocol:1, catalog:'M0_TEST', capabilities}
    }
    return {status:'DISCONNECTED'}
  } catch {
    if (dispatched) return {status:'UNKNOWN'}
    if(signal?.aborted) return {status:'CANCELLED'}
    return {status:Date.now()>=end?'DISCONNECTED':'REJECTED'}
  } finally {
    process.off('exit', cleanup)
    const cleared = cleanup()
    try { log?.close() } catch { return {status:'CLEANUP_FAILED'} }
    if (!cleared) return {status:'CLEANUP_FAILED'}
  }
}
