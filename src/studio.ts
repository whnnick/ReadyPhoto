import {quality,regression} from './quality.js'
import {readdirSync} from 'node:fs'
import {join} from 'node:path'
import {outputName} from './export.js'
import {operationStatus} from './edits.js'
import {digest,projectFolder,readSource} from './session.js'
import {inspectSource,nativeFile} from './range.js'
import {z} from 'zod'

export const filters=z.strictObject({
  orientation:z.enum(['all','portrait','landscape','square']).default('all'),
  offset:z.number().int().min(0).max(1000000).default(0)
})
export async function inventory(dir:string,{orientation,offset}:z.infer<typeof filters>) {
  const names=readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile() && !f.name.startsWith('.') &&
    (/\.jpe?g$/i.test(f.name)||nativeFile.test(f.name)) && !/_final\.jpe?g$/i.test(f.name)).map(f=>f.name).sort()
  const files=[]
  let skipped=0
  for(const name of names.slice(offset,offset+24)) {
    const path=join(dir,name)
    try {
      if(!projectFolder(dir,path)) throw Error()
      const meta=await inspectSource(readSource(path),true,path)
      if(!meta.size || meta.status!=='OK') throw Error()
      const {width,height}=meta.size
      if(orientation==='all'||orientation===(width===height?'square':width>height?'landscape':'portrait'))
        files.push({name,width,height,gainMap:!!meta.gainMap})
    } catch {skipped++}
  }
  return {files,skipped,nextOffset:names.length>offset+24?offset+24:null}
}

interface Frame {geometry?:string;width:number;height:number;image:Buffer;revision:string;photoId:string}
export const comparison=z.strictObject({
  revisions:z.array(z.string().regex(/^[a-f0-9]{64}$/)).min(1).max(3),
  radius:z.number().int().min(1).max(32).optional(),
  points:z.array(z.strictObject({x:z.number().min(0).max(1),y:z.number().min(0).max(1)})).min(1).max(16)
})
export async function compare(frames:Frame[],points:z.infer<typeof comparison>['points'],radius?:number) {
  const {default:sharp}=await import('sharp')
  const {width,height}=frames[0]
  if(!frames[0].geometry || frames.some(f=>f.geometry!==frames[0].geometry || f.width!==width || f.height!==height)) throw Error()
  const decoded=await Promise.all(frames.map(async f=>{
    const raw=await sharp(f.image).removeAlpha().toColourspace('srgb').raw().toBuffer()
    if(raw.length!==width*height*3) throw Error()
    return raw
  }))
  const samples=frames.map((f,index)=>{
    const raw=decoded[index],first=decoded[0]
    const patches=radius && points.map(({x,y})=>{
      const cx=Math.round(x*(width-1)),cy=Math.round(y*(height-1))
      const sums=[0,0,0],changes=[0,0,0]
      let count=0,changed=0
      for(let row=Math.max(0,cy-radius);row<=Math.min(height-1,cy+radius);row++){
        for(let col=Math.max(0,cx-radius);col<=Math.min(width-1,cx+radius);col++){
          const offset=3*(row*width+col)
          let peak=0
          for(let c=0;c<3;c++){
            const diff=raw[offset+c]-first[offset+c]
            sums[c]+=raw[offset+c]
            changes[c]+=diff
            peak=Math.max(peak,Math.abs(diff))
          }
          if(peak>=8) changed++
          count++
        }
      }
      const mean=(n:number)=>Math.round(n*10/count)/10
      return {mean:sums.map(mean),delta:changes.map(mean),changedPercent:mean(100*changed)}
    })
    let black=0,white=0
    for(let i=0;i<raw.length;i+=3) {
      if(Math.min(raw[i],raw[i+1],raw[i+2])===0) black++
      if(Math.max(raw[i],raw[i+1],raw[i+2])===255) white++
    }
    return {...(patches?{patches}:{}),quality:quality(raw,width,height),photoId:f.photoId,revision:f.revision,clipping:{anyChannelZero:black,anyChannelMax:white,pixels:width*height},rgb:points.map(({x,y})=>{
      const start=3*(Math.round(y*(height-1))*width+Math.round(x*(width-1)))
      return [...raw.subarray(start,start+3)]
    })}
  })
  return samples.map((sample,i)=>i?{...sample,reviewAgainstFirst:regression(samples[0].quality,sample.quality)}:sample)
}

// Never infer completed work from filenames alone. Recheck the pinned input,
// the committed receipt and the exact delivered bytes before skipping a file.
export const resumeInput=z.strictObject({
  paths:z.array(z.string().min(1).max(2048)).min(2).max(16),
  completed:z.array(z.string().regex(/^[a-f0-9]{32}$/)).min(1).max(16)
})
export function remaining(root:string,project:string,id:string,{paths,completed}:z.infer<typeof resumeInput>) {
  if(completed.length>paths.length || new Set(paths.map(p=>p.normalize().toLowerCase())).size!==paths.length) throw Error()
  for(const path of paths) if(!projectFolder(project,path)) throw Error()
  for(const [index,op] of completed.entries()) {
    const path=paths[index]
    const receipt=operationStatus(root,op)
    if(receipt.status!=='EXPORTED'||!('sha256' in receipt)||!receipt.sha256) throw Error()
    const record=readSource(join(root,'completed-'+op))
    const name=outputName(path)
    const output=join(project,receipt.batch?'batch-'+op:'',name)
    if(record.toString()!==digest([id,path,digest(readSource(path)),receipt.sha256].join('\n'))||
       digest(readSource(output))!==receipt.sha256) throw Error()
  }
  return paths.slice(completed.length)
}
