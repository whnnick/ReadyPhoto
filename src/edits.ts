import { createHash } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

export const copyInput = z.strictObject({
  operation_id:z.string().regex(/^[a-f0-9]{32}$/),
  photo_id:z.string().regex(/^[1-9]\d{0,18}$/),
  expected_revision:z.string().regex(/^[a-f0-9]{64}$/)
})
const tone = z.number().int().min(-100).max(100).optional()
export const applyInput = copyInput.extend({
  settings:z.strictObject({
    // multipleOf alone accepts some tiny nonzero values that round to zero on the wire.
    exposure:z.number().min(-5).max(5).multipleOf(0.01)
      .refine(value=>Math.round(value*100)/100===value).optional(),
    contrast:tone, highlights:tone, shadows:tone, whites:tone, blacks:tone
  }).refine(settings=>Object.keys(settings).length>0)
})

export const maskInput = copyInput.extend({
  mask:z.union([z.enum(['radial','linear','combined']),z.string().regex(/^[a-f0-9]{32}$/)]),
  localExposure:z.union([z.literal(-0.25),z.literal(0.25)])
})

const coordinate=z.number().int().min(0).max(100)
export const gradientInput=copyInput.extend({
  gradient:z.union([z.enum(['radial','linear','combined']),z.string().regex(/^[a-f0-9]{32}$/)]),
  feather:coordinate.optional(),angle:z.number().int().min(-90).max(90).optional(),
  points:z.array(coordinate).max(8).optional(),
  localExposure:z.number().min(-2).max(2).multipleOf(0.01).refine(v=>v!==0)
}).refine(({gradient,points:p,angle,feather})=>{
  if(gradient!=='radial' && (feather!==undefined || angle!==undefined)) return false
  if(gradient.length===32) return p===undefined
  if(!p || p.length!==(gradient==='combined'?8:4)) return false
  if(gradient!=='linear' && (p[0]>=p[2] || p[1]>=p[3])) return false
  return gradient==='radial' || p.at(-4)!==p.at(-2) || p.at(-3)!==p.at(-1)
})

const strength=z.number().int().min(1).max(100)
export const controllerInput=copyInput.extend({
  allow_module_switch:z.literal(true),
  action:z.discriminatedUnion('type',[
    z.strictObject({type:z.literal('auto')}),
    z.strictObject({type:z.literal('wb')}),
    z.strictObject({type:z.literal('denoise'),amount:strength}),
    z.strictObject({type:z.literal('blur'),amount:strength,bokeh:z.enum(['circle','soapbubble','blade','ring','anamorphic'])})
  ])
})

export const aiInput = copyInput.extend({
  ai:z.union([z.enum(['subject','sky','background']),z.string().regex(/^[a-f0-9]{32}$/)])
})

export const colors=['red','orange','yellow','green','aqua','blue','purple','magenta'] as const
const amount=z.number().int().min(-100).max(100)
const maskName=z.string().min(1).max(18).refine(s=>s===s.trim() && Buffer.byteLength(s)<=18 &&
  !/[\p{C}\p{Zl}\p{Zp}]/u.test(s))
export const creativeInput=copyInput.extend({
  adjustment:z.discriminatedUnion('type',[
    z.strictObject({type:z.literal('light'),index:z.number().int().min(1).max(64),highlights:tone,shadows:tone,whites:tone,blacks:tone})
      .refine(a=>[a.highlights,a.shadows,a.whites,a.blacks].some(v=>v!==undefined)),
    z.strictObject({type:z.literal('detail'),index:z.number().int().min(1).max(64),texture:tone,clarity:tone,saturation:tone,contrast:tone})
      .refine(a=>[a.texture,a.clarity,a.saturation,a.contrast].some(v=>v!==undefined)),
    z.strictObject({type:z.literal('rename'),index:z.number().int().min(1).max(64),name:maskName}),
    z.strictObject({type:z.literal('named'),name:maskName,exposure:z.number().min(-2).max(2).multipleOf(0.01)}),
    z.strictObject({type:z.literal('curve'),values:z.array(z.number().int().min(0).max(255)).length(5)}),
    z.strictObject({type:z.literal('hsl'),color:z.enum(colors),hue:amount,saturation:amount,luminance:amount}),
    z.strictObject({type:z.literal('preset'),name:z.enum(['portrait','landscape','soft'])}),
    z.strictObject({type:z.literal('mask'),index:z.number().int().min(1).max(64),exposure:z.number().min(-2).max(2).multipleOf(0.01)}),
    z.strictObject({type:z.literal('collection'),key:z.string().regex(/^[a-z0-9-]{1,24}$/)}),
    z.strictObject({type:z.literal('hdr')})
  ])
})

export const deriveInput=copyInput.extend({from_version:z.strictObject({id:copyInput.shape.photo_id,key:copyInput.shape.operation_id})})
export type Edit = z.infer<typeof controllerInput> | (z.infer<typeof copyInput> & {presetWire:string}) | z.infer<typeof deriveInput> | z.infer<typeof creativeInput> | z.infer<typeof gradientInput> | z.infer<typeof aiInput> | z.infer<typeof maskInput> | z.infer<typeof copyInput> | z.infer<typeof applyInput>

export type Delivery = z.infer<typeof copyInput> & {export:true,hdr?:boolean}

export function command(input: Edit | Delivery) {
  const target = [input.operation_id,input.photo_id,input.expected_revision].join(' ')
  if ('action' in input) {
    const a=input.action
    return 'ai '+target+' control '+a.type+('amount' in a?' '+a.amount:'')+('bokeh' in a?' '+a.bokeh:'')
  }
  if ('presetWire' in input) return 'creative '+target+' xmp '+createHash('sha256').update(input.presetWire).digest('hex').slice(0,40)
  if ('adjustment' in input) {
    const a=input.adjustment
    const args=a.type==='light'?[a.index,a.highlights??'x',a.shadows??'x',a.whites??'x',a.blacks??'x']:
      a.type==='detail'?[a.index,a.texture??'x',a.clarity??'x',a.saturation??'x',a.contrast??'x']:
      a.type==='rename'?[a.index,Buffer.from(a.name).toString('hex')]:
      a.type==='named'?[Buffer.from(a.name).toString('hex'),Math.round(a.exposure*100)]:
      a.type==='hsl'?[a.color,a.hue,a.saturation,a.luminance]:a.type==='curve'?a.values:
      a.type==='mask'?[a.index,Math.round(a.exposure*100)]:a.type==='preset'?[a.name]:a.type==='collection'?[a.key]:[]
    return ['creative',target,a.type,...args].join(' ')
  }
  if ('from_version' in input) return 'copy '+target+' '+input.from_version.id+' '+input.from_version.key
  if ('gradient' in input) return ['gradient',target,input.gradient,Math.round(input.localExposure*100),...input.points??[],
    ...(input.feather!==undefined || input.angle!==undefined?['f',input.feather??50,input.angle??0]:[])].join(' ')
  if ('ai' in input) return 'ai '+target+' '+input.ai
  if ('mask' in input) return 'mask '+target+' '+input.mask+' '+input.localExposure*100
  if ('export' in input) return 'export '+target+(input.hdr?' hdr':'')
  if (!('settings' in input)) return 'copy '+target
  const {exposure,contrast,highlights,shadows,whites,blacks} = input.settings
  const values = [exposure===undefined ? undefined : Math.round(exposure*100),
    contrast,highlights,shadows,whites,blacks].map(value=>value ?? 'x')
  return 'apply '+target+' '+values.join(' ')
}

export function checkFixture(root: string) {
  const test = join(root,'test')
  const folder = join(test,'a')
  if (!lstatSync(test).isDirectory() || !lstatSync(folder).isDirectory()) throw Error()
  for (const path of [join(test,'ReadyPhoto-M0.lrcat'),join(folder,'sample.jpg')]) {
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.nlink!==1 || !stat.size) throw Error()
  }
}

// A missing/partial receipt is never permission to reissue a command.
export function journal(root: string, edit: Edit | Delivery, validate=()=>checkFixture(root), scope="") {
  const id = edit.operation_id
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error()
  const path = join(root,'operation-'+id+'.m05')
  const hash = createHash('sha256').update(scope+command(edit)).digest('hex')
  const stat = lstatSync(path,{throwIfNoEntry:false})
  if (stat) {
    if (!stat.isFile() || stat.nlink!==1 || stat.size>1024) throw Error()
    const [saved,receipt,end] = readFileSync(path,'utf8').split('\n')
    if (saved!==hash) return {cached:'OPERATION_CONFLICT'}
    if (!receipt || end!=='') return {cached:'UNKNOWN'}
    return {cached:receipt}
  }
  validate()
  // Keep the exclusive handle through completion. Never reopen a replaced path for append.
  let fd: number | undefined
  return {
    begin() {
      validate()
      fd = openSync(path,'wx',0o600)
      writeFileSync(fd,hash+'\n')
      fsyncSync(fd)
    },
    finish(result: string) {
      if (fd===undefined) throw Error()
      writeFileSync(fd,result+'\n')
      fsyncSync(fd)
    },
    close() {
      if (fd!==undefined) closeSync(fd)
    }
  }
}

export function operationStatus(root:string,id:string) {
  if(!/^[a-f0-9]{32}$/.test(id)) throw Error()
  const path=join(root,'operation-'+id+'.m05')
  const stat=lstatSync(path,{throwIfNoEntry:false})
  if(!stat) return {operationId:id,status:'NOT_FOUND'}
  const unknown={operationId:id,status:'UNKNOWN',needsReview:true}
  if(!stat.isFile() || stat.nlink!==1 || stat.size>1024) return unknown
  const [hash,line,end,...rest]=readFileSync(path,'utf8').split('\n')
  if(!/^[a-f0-9]{64}$/.test(hash) || !line || end!=='' || rest.length) return unknown
  const edit=/^(CREATED|APPLIED) (\d+) SINGLE a (\d+) \d+ (?:[-.\d]+ ){6}([a-f0-9]{64})(?: BEFORE(?: [-.\d]+){6})?$/.exec(line)
  if(edit) return {operationId:id,status:edit[1],sourcePhotoId:edit[2],photoId:edit[3],revision:edit[4]}
  const delivery=/^EXPORTED (direct|batch) (\d+) (\d+) ([a-f0-9]{64})$/.exec(line)
  if(delivery) return {operationId:id,status:'EXPORTED',batch:delivery[1]==='batch',width:+delivery[2],height:+delivery[3],sha256:delivery[4]}
  if(!/^[A-Z_]{2,32}$/.test(line) || ['CREATED','APPLIED','EXPORTED','UNKNOWN','VERIFY_FAILED'].includes(line)) return unknown
  return {operationId:id,status:line,needsReview:false}
}
