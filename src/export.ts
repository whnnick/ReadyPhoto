import { current, sourceBytes, type Grant } from './session.js'
import { hasGainMap,nativeFile,inspectSource,decodeNative } from './range.js'
import { accessSync, constants, linkSync, realpathSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join, parse } from 'node:path'
import { checkFixture, type Delivery } from './edits.js'
import { signedJpeg } from './preview.js'

export function outputName(path:string) {
  const stem=parse(basename(path)).name
  return stem+(/_final$/i.test(stem)?'':'_Final')+'.jpg'
}
export function outputDir(root:string,grant?:Grant) {
  const out=grant?.project || (grant && process.env.READYPHOTO_OUTPUT) || join(root,'exports')
  if(!isAbsolute(out)) throw Error()
  if(!lstatSync(out,{throwIfNoEntry:false}) && out===join(root,'exports')) mkdirSync(out,{mode:0o700})
  const stat=lstatSync(out)
  if(!stat.isDirectory() || stat.dev!==lstatSync(root).dev || (grant && realpathSync.native(out).normalize()!==out.normalize())) throw Error()
  if(grant) accessSync(out,constants.W_OK | constants.X_OK)
  return out
}
function deliveryName(grant:Grant|undefined,target:Delivery) {
  if(!grant) return 'sample_Final.jpg'
  const name=outputName(grant.path)
  return target.hdr?name.replace(/_Final\.jpg$/i,'_HDR_Final.jpg'):name
}
const batch = (target:Delivery)=>'batch-'+target.operation_id

export function exportReceipt(text:string, target:Delivery, grant?:Grant) {
  const match = /^EXPORTED (direct|batch) (\d+) (\d+) ([a-f0-9]{64})$/.exec(text)
  if (!match) {
    if (['UNSUPPORTED_HDR','OUTPUT_UNAVAILABLE','READ_ONLY_TARGET','UNSUPPORTED_CROP','SOURCE_OFFLINE','NEEDS_INTERACTION','UNKNOWN','OPERATION_CONFLICT','EXPORT_DISABLED','EDIT_DISABLED','RENDER_FAILED','VERIFY_FAILED',
      'STALE_REVISION','TARGET_CHANGED','UNAVAILABLE','OUTSIDE_LAB','NO_SELECTION','SELECTION_CHANGED','MULTIPLE'].includes(text))
      return {status:text}
    throw Error()
  }
  const [,mode,width,height,sha256] = match
  const name=deliveryName(grant,target)
  const relativePath = (grant?'':'exports/')+(mode==='batch'?batch(target)+'/':'')+name
  return {status:'EXPORTED',relativePath,width:+width,height:+height,sha256,...(target.hdr?{gainMap:true}:{}),colorSpace:'sRGB',
    photoId:target.photo_id,revision:target.expected_revision,operationId:target.operation_id}
}

export async function deliver(root:string, folder:string, payload:string, target:Delivery, grant?:Grant) {
  const crop=/ CROP ([1-9]\d{0,4}) ([1-9]\d{0,4})$/.exec(payload)
  if(crop && !grant?.trustId) throw Error()
  const {data} = signedJpeg(folder,crop?payload.slice(0,crop.index):payload,target,'EXPORT')
  if(!grant) checkFixture(root)
  const source = grant?sourceBytes(grant):readFileSync(join(root,'test','a','sample.jpg'))
  const {default:sharp} = await import('sharp')
  const {default:exifr} = await import('exifr')
  const options = {reviveValues:false,translateValues:false,icc:true}
  const native=grant && nativeFile.test(grant.path)?await inspectSource(source,!!grant.trustId,grant.path):undefined
  if(native && (!native.size || native.status!=='OK')) throw Error()
  const input = native?undefined:await sharp(source).metadata()
  const output = sharp(data,{limitInputPixels:64000000,failOn:'warning'})
  const meta = await output.metadata()
  if (input && hasGainMap(source,input) && !(grant?.trustId && input.gainMap?.image)) throw Error()
  if(target.hdr) {
    if(!grant?.trustId || !(input?.gainMap?.image||native?.raw||native?.gainMap) || !meta.gainMap?.image) throw Error()
    await sharp(meta.gainMap.image,{limitInputPixels:64000000,failOn:'warning'}).stats()
  } else if(hasGainMap(data,meta)) throw Error()
  const {width,height,format,orientation,icc} = meta
  // exifr cannot decode these containers. Reuse the verified ImageIO inspection of the same bytes.
  const camera=native && grant && /\.(cr3|raf)$/i.test(grant.path)
  const original = camera ? JSON.parse(decodeNative(source,grant.path,'inspect').toString()).capture
    : await exifr.parse(source,options)
  if(camera && (!original?.Make || !original.Model || !original.DateTimeOriginal)) throw Error()
  if (input?.exif && !original) throw Error()
  const rendered = await exifr.parse(data,options)
  const full=native?.size??input?.autoOrient
  const size=crop?{width:+crop[1],height:+crop[2]}:full
  if(!full || !size || size.width*size.height>full.width*full.height) throw Error()
  if (!size || format!=='jpeg' || width!==size.width || height!==size.height ||
      (orientation ?? 1)!==1 || !icc || !/^sRGB\b/i.test(rendered.ProfileDescription) ||
      rendered.latitude!=null || rendered.longitude!=null) throw Error()
  for (const field of ['DateTimeOriginal','OffsetTimeOriginal','SubSecTimeOriginal','Make','Model','ISO','FNumber','ExposureTime','FocalLength']) {
    if (original?.[field]!=null && original[field]!==rendered[field]) throw Error()
  }
  await output.raw().toBuffer()
  // Publish the verified buffer, never a pathname Lightroom could change during decode.
  if (!lstatSync(folder).isDirectory()) throw Error()
  const path = join(folder,'verified.tmp')
  writeFileSync(path,data,{flag:'wx',mode:0o600,flush:true})
  if(grant) {current(grant,root);sourceBytes(grant)}
  const name=deliveryName(grant,target)
  const out=outputDir(root,grant)
  // Atomically publish Lightroom's bytes. Never replace a destination or reuse a batch.
  let mode = 'direct'
  try { linkSync(path,join(out,name)) }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code!=='EEXIST') throw error
    const dir = join(out,batch(target))
    mkdirSync(dir,{mode:0o700})
    linkSync(path,join(dir,name))
    mode = 'batch'
  }
  return `EXPORTED ${mode} ${width} ${height} ${(crop?payload.slice(0,crop.index):payload).slice(-64)}`
}
