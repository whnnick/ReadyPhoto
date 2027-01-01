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
const ai=z.strictObject({kind:z.enum(['subject','sky','background']),exposure:exposure.refine(n=>n!==0)})
const gradient=z.strictObject({gradient:z.enum(['radial','linear','combined']),points:z.array(z.number().int()).max(8),
  localExposure:exposure,feather:z.number().int().optional(),angle:z.number().int().optional()})
const local=z.union([ai,gradient,z.strictObject({index:z.number().int().positive(),exposure})])
const edit={
  values:values.optional(),ai:ai.optional(),gradient:gradient.optional(),masks:z.array(local).min(1).optional()
}
const ticket=z.string().regex(/^[a-f0-9]{32}$/)
export const answer=z.union([
  z.strictObject({ticket,action:z.literal('edit'),look:z.number().int().positive().optional(),...edit}),
  z.strictObject({ticket,action:z.literal('correct'),...edit,maskExposure:exposure.optional()}),
  z.strictObject({ticket,action:z.enum(['accept','skip'])})
])
type Answer=z.infer<typeof answer>
export type Owned={index:number,kind:string,exposure:number,name?:string}
type Plan={look?:number,values?:z.infer<typeof values>,ai?:z.infer<typeof ai>,gradient?:z.infer<typeof gradient>,
  masks?:z.infer<typeof local>[],maskExposure?:number}
export function plan(styles:Looks,input:Plan,allow:boolean,owned:Owned[]=[],count=0){
  const base=input.look===undefined?undefined:styles[input.look-1]
  if(input.look!==undefined&&!base) throw Error()
  const merged={...base?.values,...input.values}
  if(Object.keys(merged).some(k=>/^(Crop|Perspective|LensManualDistortion)/.test(k))) throw Error()
  const masks=[...(input.masks??[])]
  if(input.gradient) masks.unshift(input.gradient)
  if(input.ai) masks.unshift(input.ai)
  if(input.maskExposure!==undefined){
    const targets=owned.filter(m=>m.kind==='ai')
    if(targets.length!==1) throw Error()
    masks.push({index:targets[0].index,exposure:input.maskExposure})
  }
  const touched=new Set<number>()
  for(const m of masks){
    if('index' in m){
      const target=owned.find(o=>o.index===m.index)
      if(!target||target.exposure===m.exposure||touched.has(m.index)) throw Error()
      touched.add(m.index)
    }else{
      if(++count>64) throw Error()
      if('kind' in m){
        if(!allow) throw Error()
      }else gradientInput.parse({...m,photo_id:'1',expected_revision:'a'.repeat(64),operation_id:'a'.repeat(32)})
    }
  }
  const wire=Object.keys(merged).length?presetWire(merged):''
  if(!wire&&!masks.length) throw Error()
  return {wire,masks}
}

type Info={stage:'before'|'after'|'corrected',allow?:boolean,masks?:Owned[],maskCount?:number,styles?:Looks,[key:string]:unknown}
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
    if(a.action==='edit'||a.action==='correct'){
      if((a.action==='edit')!==(f.info.stage==='before')) throw Error()
      plan(f.info.styles??[],a,!!f.info.allow,f.info.masks,f.info.maskCount)
    }else if(a.action==='accept'&&f.info.stage==='before') throw Error()
    f.send(a)
    return {status:'DECISION_ACCEPTED'}
  }catch{return {status:'INVALID_DECISION'}}
}
