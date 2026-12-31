import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, openSync, lstatSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { version } from './bridge.js'

import { nativeFile } from './range.js'
import { trust } from './trust.js'
export const workspace=join(homedir(),'.readyphoto')
export const digest=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex')
export type Grant={status:'READY',catalog:string,path:string,hash:string,scope:string,write:boolean,trustId?:string,end:number,project?:string,batch?:{index:number,total:number}}

export function projectFolder(folder:string|undefined,path:string) {
  if(!folder || !isAbsolute(folder) || folder==='/' || dirname(path)!==folder ||
    path!==join(folder,basename(path)) || /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(path) ||
    (!/\.jpe?g$/i.test(path) && !nativeFile.test(path)) || Buffer.byteLength(path)>2048) return undefined
  try {
    if(lstatSync(folder).isDirectory() && realpathSync.native(folder).normalize()===folder.normalize()) return folder
  } catch {}
}

export function session(root=workspace):Grant|{status:string} {
  const file=join(root,'session')
  const stat=lstatSync(file,{throwIfNoEntry:false})
  if(!stat) return {status:'PLUGIN_DISCONNECTED'}
  if(!stat.isFile() || stat.nlink!==1 || stat.size>8192) return {status:'INVALID_SESSION'}
  const text=readFileSync(file,'utf8')
  const [build,host,rawMode,expiry,catalog,path,hash,...tail]=text.split('\n')
  const [mode,trustId,...extra]=(rawMode??'').split('@')
  if(extra.length || (trustId!==undefined && !/^[a-f0-9]{64}$/.test(trustId))) return {status:'INVALID_SESSION'}
  const match=(trustId?/^batch-([1-9]|1[0-6])-([2-9]|1[0-6])$/:/^batch-([1-8])-([2-8])$/).exec(mode)
  const batch=match?{index:+match[1],total:+match[2]}:undefined
  const end=Number(tail[0]??expiry)
  const initial=Number(expiry)
  if(!Number.isSafeInteger(end) || end>Date.now()+1801000 || tail.length>1 ||
    !/^\d{13}$/.test(expiry) || (tail.length && !/^\d{13}$/.test(tail[0])) || end<initial || !catalog || !path ||
    !isAbsolute(catalog) || !isAbsolute(path) || !/\.lrcat$/i.test(catalog) ||
    !/^[a-f0-9]{64}$/.test(hash) || (batch?batch.index>batch.total:!['read','edit','project'].includes(mode))) return {status:'INVALID_SESSION'}
  if(end<=Date.now()) return {status:'EXPIRED'}
  if(build!==version || host!=='16.0.0') return {status:'VERSION_MISMATCH'}
  const project=(batch || mode==='project')?projectFolder(process.env.READYPHOTO_PROJECT,path):undefined
  if((batch || mode==='project') && !project) return {status:'PROJECT_MISMATCH'}
  if(trustId) {
    try {
      if(!project||trust(root,project,catalog)!==trustId) throw Error()
    } catch {return {status:'TRUST_MISMATCH'}}
  }
  return {status:'READY',trustId,project,batch,catalog,path,hash,scope:digest(text.split('\n',7).join('\n')),write:mode!=='read',end}
}

export function current(grant:Grant,root=workspace) {
  const active=session(root)
  if(!('scope' in active) || active.scope!==grant.scope) throw Error('SESSION_CHANGED')
}

export function readSource(path:string) {
  const file=lstatSync(path,{throwIfNoEntry:false})
  if(!file) throw Error('SOURCE_OFFLINE')
  if(!file.isFile() || file.nlink!==1 || realpathSync.native(path).normalize()!==path.normalize())
    throw Error('INVALID_SOURCE')
  if(file.size>(nativeFile.test(path)?67108864:33554432)) throw Error('SOURCE_TOO_LARGE')
  const fd=openSync(path,constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const opened=fstatSync(fd)
    if(opened.dev!==file.dev || opened.ino!==file.ino || opened.nlink!==1 || opened.size!==file.size)
      throw Error('SOURCE_CHANGED')
    const data=readFileSync(fd)
    if(data.length!==file.size) throw Error('SOURCE_CHANGED')
    return data
  } finally {closeSync(fd)}
}

export function sourceBytes(grant:Pick<Grant,'path'|'hash'>) {
  const data=readSource(grant.path)
  if(digest(data)!==grant.hash) throw Error('SOURCE_CHANGED')
  return data
}

export function running() {
  if(process.platform!=='darwin') return undefined
  try {
    const names=execFileSync('/bin/ps',['-ax','-o','comm='],{encoding:'utf8',timeout:1500})
    return names.split('\n').some(s=>s.endsWith('/Contents/MacOS/Adobe Lightroom Classic'))
  } catch {return undefined}
}
