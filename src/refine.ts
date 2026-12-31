import {randomBytes} from 'node:crypto'
import {lstatSync} from 'node:fs'
import {join} from 'node:path'
import {z} from 'zod'
import {presetWire} from './preset.js'
import {readSource} from './session.js'
import {gradientInput} from './edits.js'

const values=z.record(z.string(),z.union([z.number(),z.array(z.number()).max(64)]))
const looks=z.array(z.strictObject({name:z.string().min(1).max(80),guide:z.string().max(500),values})).max(12)
type Looks=z.infer<typeof looks>
export function loadLooks(root:string,id:string){
  const path=join(root,'style-'+id+'.json')
  const s=lstatSync(path,{throwIfNoEntry:false})
  if(!s) return []
  if(s.size>65536||s.uid!==process.getuid!()||(s.mode&0o077)) throw Error()
  const result=looks.parse(JSON.parse(readSource(path).toString()))
  for(const look of result) plan([],{values:look.values},false)
  return result
}

const exposure=z.number().min(-2).max(2).multipleOf(.01)
const edit={
  values:values.optional(),
  ai:z.strictObject({kind:z.enum(['subject','sky','background']),exposure:exposure.refine(n=>n!==0)}).optional(),
  gradient:z.strictObject({gradient:z.enum(['radial','linear','combined']),points:z.array(z.number().int()).max(8),localExposure:exposure}).optional()
}
const ticket=z.string().regex(/^[a-f0-9]{32}$/)
export const answer=z.union([
  z.strictObject({ticket,action:z.literal('edit'),look:z.number().int().positive().optional(),...edit}),
  z.strictObject({ticket,action:z.literal('correct'),values:values.optional(),maskExposure:exposure.optional()}),
  z.strictObject({ticket,action:z.enum(['accept','skip'])})
])
type Answer=z.infer<typeof answer>
type Plan={look?:number,values?:z.infer<typeof values>,ai?:z.infer<typeof edit.ai>,gradient?:z.infer<typeof edit.gradient>}
export function plan(styles:Looks,input:Plan,allow:boolean){
  const base=input.look===undefined?undefined:styles[input.look-1]
  if((input.look!==undefined&&!base)||(input.ai&&!allow)) throw Error()
  const merged={...base?.values,...input.values}
  if(Object.keys(merged).some(k=>/^(Crop|Perspective|LensManualDistortion)/.test(k))) throw Error()
  if(input.gradient) gradientInput.parse({...input.gradient,photo_id:'1',expected_revision:'a'.repeat(64),operation_id:'a'.repeat(32)})
  return {wire:presetWire(merged),ai:input.ai,gradient:input.gradient}
}

type Info={stage:'before'|'after'|'corrected',allow?:boolean,mask?:number,styles?:Looks,[key:string]:unknown}
type Frame={id:string,ticket:string,info:Info,image:Buffer,send:(a:Answer)=>void,valid:()=>boolean}
const frames=new Map<string,Frame>()
// Frames remain in the running image-enabled process. Never write client pixels to the job database.
export function question(job:string,id:string,info:Info,image:Buffer,valid:()=>boolean){
  return new Promise<Answer>((resolve,reject)=>{
    const end=Date.now()+10*60*1000
    const timer=setInterval(()=>{
      try{if(Date.now()<end&&valid()) return}catch{}
      clearInterval(timer)
      frames.delete(job)
      reject(Error('REVIEW_INTERRUPTED'))
    },500)
    frames.set(job,{id,ticket:randomBytes(16).toString('hex'),info,image,valid,
      send:a=>{clearInterval(timer);frames.delete(job);resolve(a)}})
  })
}
export function review(job:string,id:string){
  const f=frames.get(job)
  if(!f||f.id!==id||!f.valid()) return {status:'NO_FRAME'} as const
  return {status:'VISUAL_REVIEW',ticket:f.ticket,...f.info,image:f.image} as const
}
export function decision(job:string,id:string,input:z.infer<typeof answer>){
  const f=frames.get(job)
  if(!f||f.id!==id||f.ticket!==input.ticket||!f.valid()) return {status:'STALE_FRAME'}
  try{
    const a=answer.parse(input)
    if(a.action==='edit'){
      if(f.info.stage!=='before') throw Error()
      plan(f.info.styles??[],a,!!f.info.allow)
    }else if(a.action==='correct'){
      if(f.info.stage!=='after'||(a.maskExposure!==undefined&&!f.info.mask)||
        (!a.values&&a.maskExposure===undefined)) throw Error()
      if(a.values) plan([],a,false)
    }else if(a.action==='accept'&&f.info.stage==='before') throw Error()
    f.send(a)
    return {status:'DECISION_ACCEPTED'}
  }catch{return {status:'INVALID_DECISION'}}
}
