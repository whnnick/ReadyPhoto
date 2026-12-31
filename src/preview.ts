import {quality} from './quality.js'
import { hasGainMap } from './range.js'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { z } from 'zod'
import { copyInput } from './edits.js'

export const previewInput = copyInput.pick({photo_id:true,expected_revision:true})
export type Preview = z.infer<typeof previewInput>
const hash = (data:Buffer)=>createHash('sha256').update(data).digest('hex')

export function signedJpeg(folder:string, payload:string, target:Preview, kind:'PREVIEW'|'EXPORT') {
  if (!lstatSync(folder).isDirectory()) throw Error()
  const files = readdirSync(folder)
  if (files.length!==1 || !/\.jpe?g$/i.test(files[0])) throw Error()
  const path = join(folder,files[0])
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.nlink!==1 || stat.size>(kind==='EXPORT'?33554432:4194304)) throw Error()
  const data = readFileSync(path)
  const {photo_id:photoId,expected_revision:revision} = target
  if (payload!==`${kind} ${photoId} ${revision} ${hash(data)}` ||
      data.readUInt16BE()!==0xffd8 || data.readUInt16BE(data.length-2)!==0xffd9) throw Error()
  return {path,data,photoId,revision}
}

export async function readPreview(folder:string, payload:string, target:Preview) {
  const geometry=/^PREVIEW [0-9]+ [a-f0-9]{64} [a-f0-9]{64} ([a-f0-9]{64})$/.exec(payload)?.[1]
  const {data,photoId,revision} = signedJpeg(folder,geometry?payload.slice(0,-65):payload,target,'PREVIEW')
  const {default:sharp} = await import('sharp')
  const input = sharp(data,{limitInputPixels:1024*1024,failOn:'warning'})
  const meta = await input.metadata()
  if (hasGainMap(data,meta) || meta.format!=='jpeg' || meta.width>1024 || meta.height>1024) throw Error()
  const {data:image,info:{width,height}} = await input.autoOrient().toColourspace('srgb').png().toBuffer({resolveWithObject:true})
  const assessment=quality(await sharp(image).removeAlpha().toColourspace('srgb').raw().toBuffer(),width,height)
  return {status:'RENDERED',quality:assessment,geometry,source:'LrExportSession',photoId,revision,width,height,colorSpace:'sRGB',
    verifiedAt:new Date().toISOString(),sha256:hash(image),image}
}
