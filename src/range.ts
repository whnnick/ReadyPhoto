import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {basename,dirname,extname,join} from 'node:path'
import type { Metadata } from 'sharp'

export const nativeFile=/\.(heic|heif|nef|arw|dng|cr2|cr3|raf|orf|rw2)$/i
// Cache only inspection results for identical bytes. Every call still checks the source digest.
const inspections=new Map<string,Buffer>()
export function decodeNative(data:Buffer,path:string,mode:'inspect'|'thumbnail'){
  if(!nativeFile.test(path)||process.platform!=='darwin'||basename(process.execPath)!=='readyphoto'||
    data.length>67108864||data.readUInt16BE()===0xffd8) throw Error()
  const key=mode==='inspect'?extname(path)+createHash('sha256').update(data).digest('hex'):undefined
  if(key && inspections.has(key)) return inspections.get(key)!
  const output=execFileSync(join(dirname(process.execPath),'photo-analysis'),[mode],{
    input:data,timeout:12000,maxBuffer:4194304,stdio:['pipe','pipe','ignore'],
    env:{RP_IMAGE_TYPE:extname(path).slice(1).toLowerCase()}
  })
  if(key && output.length<4096){
    if(inspections.size>=24) inspections.delete(inspections.keys().next().value!)
    inspections.set(key,output)
  }
  return output
}

// Conservative SDR gate. A marker alone can veto conversion but cannot prove usable HDR.
export function hasGainMap(bytes:Buffer, meta:Metadata) {
  return !!meta.gainMap || bytes.includes('urn:com:apple:photo:2020:aux:hdrgainmap') ||
    bytes.includes('MPF\0') || bytes.includes('hdrgm:') || bytes.includes('urn:iso:std:iso:ts:21496:-1') ||
    bytes.includes('http://ns.adobe.com/hdr-gain-map/')
}

// Header parsing alone can accept a truncated scan. Validate before reporting availability.
export async function inspectSource(data:Buffer,allowGainMap=false,path='') {
  const {default:sharp}=await import('sharp')
  try {
    if(path && !/\.jpe?g$/i.test(path)){
      if(!allowGainMap || !nativeFile.test(path)) return {status:'UNSUPPORTED_SOURCE'}
      const m=JSON.parse(decodeNative(data,path,'inspect').toString())
      const ext=extname(path).slice(1).toLowerCase()
      const raw=!/^hei[cf]$/.test(ext)
      if(m.raw!==raw || (raw && m.extension!==ext) || !Number.isInteger(m.width) || !Number.isInteger(m.height) ||
         m.width<1 || m.height<1 || m.width*m.height>64000000) return {status:'INVALID_SOURCE'}
      return {status:'OK',size:{width:Number(m.width),height:Number(m.height)},gainMap:m.gainMap===true,raw,format:ext,depth:Number(m.depth)}
    }
    const image=sharp(data,{limitInputPixels:64000000,failOn:'warning'})
    const meta=await image.metadata()
    if(meta.format!=='jpeg') return {status:'INVALID_SOURCE'}
    const gainMap=meta.gainMap?.image
    if(hasGainMap(data,meta) && !(allowGainMap && gainMap)) return {status:'UNSUPPORTED_HDR',size:meta.autoOrient}
    if(meta.depth!=='uchar' || !['srgb','b-w'].includes(meta.space) || (meta.pages??1)>1)
      return {status:'UNSUPPORTED_SOURCE',size:meta.autoOrient}
    if(gainMap) await sharp(gainMap,{limitInputPixels:64000000,failOn:'warning'}).stats()
    await image.stats()
    return {status:'OK',size:meta.autoOrient,gainMap:!!gainMap}
  } catch {return {status:'INVALID_SOURCE'}}
}
