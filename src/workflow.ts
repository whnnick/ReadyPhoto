import {randomBytes} from 'node:crypto'
import {readdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {basename,dirname,join} from 'node:path'
import {z} from 'zod'
import {combinedPreset,parsePreset} from './preset.js'
import {applyInput,copyInput} from './edits.js'
import {digest,projectFolder,readSource} from './session.js'
import {inspectSource,decodeNative,nativeFile} from './range.js'

const label=z.string().trim().min(1).max(48).regex(/^[\p{L}\p{M}\p{N} _-]+$/u)
const settings=applyInput.shape.settings
const item=z.strictObject({name:label,settings:z.union([settings,z.strictObject({})]),
  extra:z.record(z.string(),z.union([z.number(),z.array(z.number())])).optional()})
export const presetInput=z.discriminatedUnion('action',[
  z.strictObject({action:z.literal('list')}),
  z.strictObject({action:z.literal('xmp'),name:label}),
  copyInput.omit({operation_id:true}).extend({action:z.literal('capture'),name:label,
    fields:z.array(z.string().regex(/^[A-Za-z][a-zA-Z0-9]{0,48}$/)).min(1).max(96)}),
  z.strictObject({action:z.literal('save'),name:label,settings}),
  z.strictObject({action:z.literal('inspect'),file:z.string().max(180).regex(/^[^./\\\p{C}][^/\\\p{C}]*\.xmp$/u)}),
  z.strictObject({action:z.literal('import'),name:label,allow_partial:z.boolean().optional(),file:z.string().max(180).regex(/^[^./\\\p{C}][^/\\\p{C}]*\.(readyphoto\.json|xmp)$/u)}),
  copyInput.extend({action:z.literal('apply'),name:label})
])
function analyze(mode:'xmp'|'subject',input:Buffer){
  if(process.platform!=='darwin'||basename(process.execPath)!=='readyphoto'||input.length>1048576) throw Error()
  const helper=join(dirname(process.execPath),'photo-analysis')
  return JSON.parse(execFileSync(helper,[mode],{input,encoding:'utf8',timeout:5000,maxBuffer:65536,stdio:['pipe','pipe','ignore']}))
}
function localJson(path:string){
  const bytes=readSource(path)
  if(bytes.length>16384) throw Error()
  return JSON.parse(bytes.toString('utf8'))
}
function put(path:string,value:object){
  writeFileSync(path,JSON.stringify(value),{flag:'wx',mode:0o600,flush:true})
}
export function presets(root:string,project:string,id:string,args:z.infer<typeof presetInput>,panel?:Record<string,number|number[]>){
  const prefix='look-'+id+'-'
  if(args.action==='list'){
    const items=readdirSync(root).filter(n=>n.startsWith(prefix)).map(n=>item.parse(localJson(join(root,n))))
    return {status:'PRESETS',items}
  }
  if(args.action==='inspect'){
    const parsed=parsePreset(analyze('xmp',readSource(join(project,args.file))))
    return {status:'INSPECTED',...parsed}
  }
  const name=args.name.normalize()
  const path=join(root,prefix+digest(name))
  if(args.action==='apply'||args.action==='xmp'){
    const saved=item.parse(localJson(path))
    if(saved.name!==name) throw Error()
    if(args.action==='xmp'){
      const lines=combinedPreset(saved.settings,saved.extra??{}).split('\n')
      const body=lines.map(line=>{
        const [key,...values]=line.split(' ')
        if(!key.startsWith('ToneCurvePV2012')) return '<crs:'+key+'>'+values[0]+'</crs:'+key+'>'
        let points=''
        for(let i=0;i<values.length;i+=2) points+='<rdf:li>'+values[i]+', '+values[i+1]+'</rdf:li>'
        return '<crs:'+key+'><rdf:Seq>'+points+'</rdf:Seq></crs:'+key+'>'
      }).join('')
      const xml='<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"><rdf:Description rdf:about="">'+body+'</rdf:Description></rdf:RDF>'
      return {status:'XMP',xml}
    }
    return {status:'READY',settings:saved.settings,wire:saved.extra?combinedPreset(saved.settings,saved.extra):undefined}
  }
  if(args.action==='import' && basename(args.file)!==args.file) throw Error()
  if(args.action==='capture' || (args.action==='import' && args.file.endsWith('.xmp'))){
    const input=args.action==='capture'?Object.fromEntries(args.fields.map(field=>{
      if(!panel || !Object.hasOwn(panel,field)) throw Error()
      return [field,panel[field]]
    })):analyze('xmp',readSource(join(project,args.file)))
    const {settings,extra,unsupported}=parsePreset(input)
    if(unsupported.length && (args.action==='capture'||!args.allow_partial)) return {status:'UNSUPPORTED_PRESET_FIELDS',unsupported}
    combinedPreset(settings,extra)
    const saved=item.parse({name,settings,extra})
    put(path,saved)
    return {status:'SAVED',...saved,unsupported}
  }
  const values=args.action==='save'?args.settings:localJson(join(project,args.file))
  const saved={name,settings:settings.parse(values)}
  put(path,saved)
  return {status:'SAVED',...saved}
}

export const groupInput=z.strictObject({
  files:z.array(z.strictObject({file:z.string().min(1).max(255),subject:label.optional()})).min(2).max(24)
})
export async function groups(project:string,files:z.infer<typeof groupInput>['files']){
  const {default:sharp}=await import('sharp')
  const buckets=new Map<string,{subject?:string,light:string,tone:string,photos:{file:string,luma:number,labels:string[]}[]}>()
  const seen=new Set<string>()
  for(const {file,subject} of files){
    const path=join(project,file)
    const key=file.normalize().toLowerCase()
    if(file!==basename(file)||file.startsWith('.')||seen.has(key)||!projectFolder(project,path)) throw Error()
    seen.add(key)
    const data=readSource(path)
    if((await inspectSource(data,true,path)).status!=='OK') throw Error()
    const image=nativeFile.test(path)?decodeNative(data,path,'thumbnail'):data
    const rgb=await sharp(image).resize(48,48,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer()
    let y=0,temperature=0
    for(let i=0;i<rgb.length;i+=3){
      y+=0.2126*rgb[i]+0.7152*rgb[i+1]+0.0722*rgb[i+2]
      temperature+=rgb[i]-rgb[i+2]
    }
    const luma=Math.round(y/(48*48)),delta=temperature/(48*48)
    const light=luma<85?'dark':luma>170?'bright':'mid'
    const tone=delta>18?'warm':delta< -18?'cool':'neutral'
    let labels:string[]=[]
    if(!subject && process.platform==='darwin' && basename(process.execPath)==='readyphoto'){
      const thumbnail=await sharp(image).autoOrient().resize(448,448,{fit:'inside',withoutEnlargement:true}).jpeg().toBuffer()
      labels=z.array(z.string().max(100)).max(6).parse(analyze('subject',thumbnail))
    }
    const category=subject??labels.find(n=>!['frozen','liquid','clothing','outdoor','indoor'].includes(n))??labels[0]
    const group=JSON.stringify([category,light,tone])
    if(!buckets.has(group)) buckets.set(group,{subject:category,light,tone,photos:[]})
    buckets.get(group)!.photos.push({file,luma,labels})
  }
  return {status:'GROUPED',groups:[...buckets.values()]}
}

const failure=z.strictObject({
  id:copyInput.shape.operation_id,files:z.array(z.string()).max(16),task:z.string(),status:z.string(),
  operationId:copyInput.shape.operation_id.optional(),time:z.number()
})
export const failureInput=z.strictObject({dismiss:copyInput.shape.operation_id.optional(),offset:z.number().int().nonnegative().optional()})
export function recordFailure(root:string,key:string,files:string[],task:string,status:string,operationId?:string){
  const id=randomBytes(16).toString('hex')
  const entry=failure.parse({id,files:files.map(p=>basename(p)),task,status,operationId,time:Date.now()})
  put(join(root,'failure-'+key+'-'+id),entry)
  return id
}
export function failures(root:string,key:string,{dismiss,offset=0}:z.infer<typeof failureInput>){
  const prefix='failure-'+key+'-'
  if(dismiss){
    const path=join(root,prefix+copyInput.shape.operation_id.parse(dismiss))
    if(failure.parse(localJson(path)).id!==dismiss) throw Error()
    unlinkSync(path)
  }
  const all=readdirSync(root).filter(n=>n.startsWith(prefix)).map(n=>failure.parse(localJson(join(root,n))))
    .sort((a,b)=>b.time-a.time)
  return {status:'FAILURES',items:all.slice(offset,offset+20),total:all.length,nextOffset:all.length>offset+20?offset+20:null}
}
