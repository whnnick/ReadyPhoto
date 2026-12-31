import { execFile } from 'node:child_process'
import { watch } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { session, workspace } from './session.js'

// Renewal keeps the scope. Advancing a batch rotates it without user approval.
export function newApproval(previous?:string) {
  let trustId:string|undefined
  return (grant:ReturnType<typeof session>)=>{
    if(!('scope' in grant) || grant.scope===previous) return
    previous=grant.scope
    if(grant.trustId && grant.trustId===trustId) return
    trustId=grant.trustId
    if(!grant.batch || grant.batch.index===1) return grant.catalog
  }
}

export function watchApprovals() {
  if(process.platform!=='darwin' || basename(process.execPath)!=='readyphoto') return
  try {
    const initial=session()
    const approved=newApproval('scope' in initial?initial.scope:undefined)
    const watcher=watch(workspace,{persistent:false},(_,file)=>{
      if(file!=='session') return
      try {
        const catalog=approved(session())
        if(catalog) execFile(join(dirname(process.execPath),'minimize'),[basename(catalog)],{timeout:2500},()=>{})
      } catch {} // A session may disappear between notification and read.
    })
    watcher.on('error',()=>watcher.close())
  } catch {} // Window management must never prevent a connection.
}
