import { execFile,execFileSync } from 'node:child_process'
import { constants, readFileSync, accessSync, lstatSync, rmSync, writeFileSync } from 'node:fs'
import { basename,dirname,join } from 'node:path'
import { check, version, releaseRequest } from './bridge.js'
import { digest, projectFolder, readSource, running, session, sourceBytes } from './session.js'
import { trust } from './trust.js'
import { setTimeout as delay } from 'node:timers/promises'
import { inspectSource } from './range.js'

function launch() {
  if(process.platform!=='darwin') throw Error()
  execFileSync('/usr/bin/open',['-g','/Applications/Adobe Lightroom Classic/Adobe Lightroom Classic.app'],
    {timeout:5000,stdio:'ignore'})
}

// The plug-in issues each session after confirmation or local trust verification.
export async function requestProject(root:string,project:string,input:string|string[],isRunning=running,start=launch,expectedTrust?:string) {
  try {
    check(root)
    let id
    try {id=trust(root,project)} catch {return {status:'TRUST_MISMATCH'}}
    if(expectedTrust && id!==expectedTrust) return {status:'TRUST_MISMATCH'}
    const paths=typeof input==='string'?[input]:input
    if(!paths.length || paths.length>(id?16:8) || new Set(paths.map(p=>p.normalize().toLowerCase())).size!==paths.length ||
      paths.some(p=>!projectFolder(project,p))) return {status:'INVALID_PROJECT_PATH'}
    if(lstatSync(project).dev!==lstatSync(root).dev) return {status:'OUTPUT_UNAVAILABLE'}
    accessSync(project,constants.W_OK|constants.X_OK)
    const pairs:string[]=[]
    for(const path of paths) {
      const data=readSource(path)
      const {status}=await inspectSource(data,!!id,path)
      if(status!=='OK') return {status}
      pairs.push(path,digest(data))
    }
    for(let i=0;i<pairs.length;i+=2) sourceBytes({path:pairs[i],hash:pairs[i+1]})
    const active=session(root)
    if(id) releaseRequest(root)
    if(id && lstatSync(join(root,'request'),{throwIfNoEntry:false})) return {status:'PROJECT_BUSY'}
    const previous='scope' in active?active.scope:undefined
    if(!['EXPIRED','PLUGIN_DISCONNECTED'].includes(active.status) &&
      !(id && 'trustId' in active && active.trustId===id)) return {status:'END_CURRENT_SESSION'}
    const file=join(root,id?'trusted-request':'project-request')
    const prior=lstatSync(file,{throwIfNoEntry:false})
    if(prior) {
      if(!prior.isFile() || prior.nlink!==1 || Date.now()-prior.mtimeMs<300000) return {status:'PROJECT_BUSY'}
      rmSync(file)
    }
    const started=isRunning()
    if(started===undefined) return {status:'HOST_UNAVAILABLE'}
    if(!started) {
      try {start()} catch {return {status:'LAUNCH_FAILED'}}
    }
    const expires=Date.now()+300000
    writeFileSync(file,[id?version+'@'+id:version,expires,...pairs].join('\n'),{flag:'wx',mode:0o600,flush:true})
    if(id) {
      if(!started && process.platform==='darwin' && basename(process.execPath)==='readyphoto') {
        const catalog=readFileSync(join(root,'trusted-project'),'utf8').split('\n')[4]
        if(trust(root,project,catalog)!==id) return {status:'TRUST_MISMATCH'}
        execFile(join(dirname(process.execPath),'minimize'),[catalog,'--cold'],{timeout:40000},()=>{})
      }
      const until=Date.now()+45000
      let consumedAt=0
      while(Date.now()<until) {
        await delay(250)
        const grant=session(root)
        if('scope' in grant && grant.scope!==previous) {
          if(grant.trustId!==id || grant.path!==paths[0] || grant.hash!==pairs[1] ||
            (grant.batch?.total??1)!==paths.length) return {status:'SESSION_CHANGED'}
          return {status:'PROJECT_READY',count:paths.length,action:'Read the selection and verify the filename before editing.'}
        }
        if(!lstatSync(file,{throwIfNoEntry:false}) && !('scope' in grant)) {
          // The plug-in consumes the request before publishing the new grant.
          consumedAt ||= Date.now()
          if(Date.now()-consumedAt>=10000) return {status:'PROJECT_UNAVAILABLE'}
        }
      }
      return {status:'PROJECT_PENDING',expires,action:'If startup is paused, bring Lightroom Library forward once. Check the selected project photo before editing. Do not resubmit.'}
    }
    return {status:'CONFIRM_IN_LIGHTROOM',launchRequested:!started,expires,count:paths.length,
      action:'Library > Plug-in Extras > ReadyPhoto: confirm project JPEG. Check the catalog and path, then call get_selected_photos.'}
  } catch(e) {
    if(e instanceof Error && /^(SOURCE_CHANGED|SOURCE_OFFLINE|INVALID_SOURCE|SOURCE_TOO_LARGE)$/.test(e.message)) return {status:e.message}
    return {status:'PROJECT_UNAVAILABLE'}
  }
}
