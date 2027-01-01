import {loadLooks,question,plan,type Owned} from './refine.js'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import {lstatSync,readdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {z} from 'zod'
import {check,probe} from './bridge.js'
import {trust} from './trust.js'
import {requestProject} from './project.js'
import {session,projectFolder,readSource,digest,current} from './session.js'
import {inspectSource} from './range.js'
import {remaining} from './studio.js'
import {regression,type quality} from './quality.js'
import {operationStatus} from './edits.js'
import {outputName} from './export.js'

const job=z.string().regex(/^[a-f0-9]{32}$/)
const mode={professional:z.boolean().optional(),allow_module_switch:z.boolean().optional()}
export const queueInput=z.union([
  z.strictObject({action:z.literal('start'),...mode,paths:z.array(z.string().min(1).max(2048)).min(1)}),
  z.strictObject({action:z.literal('start'),...mode,all:z.literal(true)}),
  z.strictObject({action:z.literal('status'),job:job.optional(),offset:z.number().int().nonnegative().optional()}),
  z.strictObject({action:z.enum(['pause','resume','retry','cancel']),job})
])
const token=()=>randomBytes(16).toString('hex')
type Item={n:number,path:string,hash:string|null,state:string,op:string|null}
type Job={id:string,state:string,pid:number}
function alive(pid:number){
  if(pid<=0) return false
  try{process.kill(pid,0);return true}catch(e){return (e as NodeJS.ErrnoException).code!=='ESRCH'}
}
export function tones(base:{exposure:number,shadows:number,highlights:number,contrast:number},q:{p05:number,p50:number,p95:number}){
  const clamp=(n:number)=>Math.max(-100,Math.min(100,Math.round(n)))
  const ev=q.p50<85 && q.p95<245?Math.min(.4,(100-q.p50)/200):q.p50>190&&q.p95>=250?-.1:0
  return {exposure:Math.max(-5,Math.min(5,Math.round((base.exposure+ev)*100)/100)),
    shadows:clamp(base.shadows+(q.p05<35?15:5)),highlights:clamp(base.highlights-(q.p95>230?22:8)),
    contrast:clamp(base.contrast+(q.p95-q.p05<140?7:2))}
}

// A single durable queue per grant. Only the owning process runs Lightroom operations.
// Commit intent before any mutation. An ambiguous write must never be replayed.
export function queue(root:string,dir:string,task:z.infer<typeof queueInput>,images=false){
  check(root)
  const id=trust(root,dir)
  if(!id) return {status:'TRUST_REQUIRED'}
  const file=join(root,'queue-'+id+'.sqlite')
  const stat=lstatSync(file,{throwIfNoEntry:false})
  if(stat && (!stat.isFile()||stat.nlink!==1||stat.uid!==process.getuid!())) throw Error()
  const db=new DatabaseSync(file)
  let running=false
  try{
    db.exec(`PRAGMA busy_timeout=2000;
      CREATE TABLE IF NOT EXISTS visual(job TEXT PRIMARY KEY,allow INTEGER,profile TEXT);
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,state TEXT,pid INTEGER);
      CREATE TABLE IF NOT EXISTS items(job TEXT,n INTEGER,path TEXT,hash TEXT,state TEXT DEFAULT 'pending',
        error TEXT,op TEXT,output TEXT,checks TEXT,PRIMARY KEY(job,n));
      CREATE INDEX IF NOT EXISTS todo ON items(job,state,n);
      BEGIN IMMEDIATE`)
    const last=db.prepare('SELECT * FROM jobs ORDER BY rowid DESC LIMIT 1').get() as Job|undefined
    if(last?.pid && !alive(last.pid)){
      if(last.state==='running') last.state='interrupted'
      db.prepare("UPDATE jobs SET state=?,pid=0 WHERE id=?").run(last.state,last.id)
      last.pid=0
    }
    if(task.action==='status'){
      const j=task.job?db.prepare('SELECT * FROM jobs WHERE id=?').get(task.job) as Job|undefined:last
      if(!j) return {status:'NO_JOB'}
      db.exec('COMMIT')
      const counts=db.prepare('SELECT state,count(*) AS count FROM items WHERE job=? GROUP BY state').all(j.id)
      const offset=task.offset??0
      const total=counts.reduce((s,r)=>s+Number(r.count),0)
      const rows=db.prepare('SELECT n,path,state,error,op,output,checks FROM items WHERE job=? ORDER BY n LIMIT 32 OFFSET ?').all(j.id,offset)
      const active=db.prepare("SELECT n,path FROM items WHERE job=? AND state IN ('pending','editing','exporting') ORDER BY n LIMIT 1").get(j.id)
      return {status:'JOB_STATUS',professional:!!db.prepare('SELECT 1 FROM visual WHERE job=?').get(j.id),job:j.id,state:j.state,total,counts:Object.fromEntries(counts.map(r=>[r.state,r.count])),
        current:active?.n,nextOffset:offset+rows.length<total?offset+rows.length:null,
        items:rows.map(({path,...r})=>({...r,name:basename(String(path))}))}
    }
    if(task.action!=='start' && last?.id!==task.job) return {status:'JOB_MISMATCH'}
    if(task.action==='pause'||task.action==='cancel'){
      if(!last || ['complete','cancelled'].includes(last.state)) return {status:'JOB_CLOSED'}
      const state=task.action==='cancel'?'cancelled':'paused'
      db.prepare('UPDATE jobs SET state=? WHERE id=?').run(state,last.id)
      db.exec('COMMIT')
      return {status:'JOB_STOP_REQUESTED',state,job:last.id}
    }
    if(last?.pid || (task.action==='start' && last && !['complete','cancelled'].includes(last.state)))
      return {status:'JOB_BUSY',job:last!.id}
    const key=task.action==='start'?token():task.job
    const visual=task.action==='start'?((task.professional??images)?{allow:Number(!!task.allow_module_switch),profile:''}:undefined):
      db.prepare('SELECT allow,profile FROM visual WHERE job=?').get(key)
    if(visual&&!images) return {status:'IMAGE_MODE_REQUIRED'}
    const styles=visual?loadLooks(root,id):[]
    const profile=digest(JSON.stringify(styles))
    if(visual&&task.action!=='start'&&profile!==visual.profile) return {status:'STYLE_CHANGED'}
    if(task.action==='start'){
      if(visual) db.prepare('INSERT INTO visual VALUES(?,?,?)').run(key,visual.allow,profile)
      const valid=(p:string)=>projectFolder(dir,p)&&!basename(p).startsWith('.')&&!/_final\.jpe?g$/i.test(p)
      const paths='paths' in task?task.paths:readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()).map(f=>join(dir,f.name)).filter(valid).sort()
      if(!paths.length||!paths.every(valid)||new Set(paths.map(p=>p.normalize().toLowerCase())).size!==paths.length)
        return {status:'INVALID_PROJECT_PATH'}
      db.prepare("INSERT INTO jobs VALUES(?,'running',?)").run(key,process.pid)
      const add=db.prepare('INSERT INTO items(job,n,path) VALUES(?,?,?)')
      paths.forEach((p,i)=>add.run(key,i+1,p))
    }else{
      if(!last||['complete','cancelled'].includes(last.state)) return {status:'JOB_CLOSED'}
      db.prepare("UPDATE jobs SET state='running',pid=? WHERE id=?").run(process.pid,key)
      if(task.action==='retry') db.prepare("UPDATE items SET state='pending',error=NULL WHERE job=? AND state='failed'").run(key)
    }
    db.exec('COMMIT')
    running=true
    void run(db,root,dir,id,key,task.action!=='start',visual?{allow:!!visual.allow,styles}:undefined)
    return {status:'JOB_STARTED',job:key,...(visual?{action:'Call refine_photo repeatedly for each frame until project_queue status is complete or attention.'}:{})}
  }finally{if(!running) db.close()}
}

async function run(db:DatabaseSync,root:string,dir:string,id:string,key:string,resuming:boolean,visual?:{allow:boolean,styles:ReturnType<typeof loadLooks>}){
  const state=(item:Item,value:string,error:string|null=null,op:string|null=null)=>{
    db.prepare('UPDATE items SET state=?,error=?,op=? WHERE job=? AND n=?').run(value,error,op,key,item.n)
  }
  const active=()=>trust(root,dir)===id && db.prepare('SELECT state FROM jobs WHERE id=?').get(key)?.state==='running'
  const verify=(item:Item,op:string)=>{
    remaining(root,dir,id,{paths:[item.path],completed:[op]})
    const receipt=operationStatus(root,op)
    if(!('batch' in receipt)) throw Error()
    const output=(receipt.batch?'batch-'+op+'/':'')+outputName(item.path)
    db.prepare("UPDATE items SET state='done',output=?,error=NULL WHERE job=? AND n=?").run(output,key,item.n)
  }
  let finish='interrupted'
  try{
    await delay(1)
    if(resuming){
      const prior=db.prepare("SELECT * FROM items WHERE job=? AND state IN ('editing','exporting','done')").all(key) as Item[]
      for(const item of prior){
        if(!active()) return
        try{
          if(item.state==='editing'||!item.op) throw Error()
          verify(item,item.op)
        }catch{state(item,'review','CHECK_RECEIPT',item.op)}
        await delay(0)
      }
    }
    while(active()){
      const next=db.prepare("SELECT * FROM items WHERE job=? AND state='pending' ORDER BY n LIMIT 16").all(key) as Item[]
      if(!next.length){
        finish=db.prepare("SELECT 1 FROM items WHERE job=? AND state!='done' LIMIT 1").get(key)?'attention':'complete'
        return
      }
      const group:Item[]=[]
      for(const item of next){
        if(!active()) return
        try{
          const bytes=readSource(item.path),hash=digest(bytes)
          if(item.hash && item.hash!==hash){state(item,'review','SOURCE_CHANGED');continue}
          const info=await inspectSource(bytes,true,item.path)
          if(info.status!=='OK'){state(item,'failed',info.status);continue}
          item.hash=hash
          db.prepare('UPDATE items SET hash=? WHERE job=? AND n=?').run(hash,key,item.n)
          group.push(item)
        }catch{state(item,'failed','SOURCE_UNAVAILABLE')}
        await delay(0)
      }
      if(!group.length) continue
      if(!active()) return
      const opened=await requestProject(root,dir,group.map(i=>i.path),undefined,undefined,id)
      if(opened.status!=='PROJECT_READY'){state(group[0],'pending',opened.status);return}
      for(const [index,item] of group.entries()){
        if(!active()) return
        const grant=session(root)
        if(!('scope' in grant)||grant.trustId!==id||grant.path!==item.path||grant.hash!==item.hash||
          (grant.batch?.index??1)!==index+1||(grant.batch?.total??1)!==group.length) return
        // Match the plug-in deadline windows. A longer deadline stalls discovery.
        const call=(op:Parameters<typeof probe>[2])=>probe(root,
          typeof op==='object' && ('export' in op || 'ai' in op || !('operation_id' in op))?45000:20000,op,grant) as Promise<{
          status:string,image?:Buffer,maskCount?:number,professional?:{groups?:Owned[],panel?:Record<string,unknown>},photoId?:string,masterId?:string,revision?:string,virtualCopy?:boolean,
          develop?:Parameters<typeof tones>[0],quality?:ReturnType<typeof quality>,sha256?:string
        }>
        const p=await call('selection')
        if(p.status!=='SINGLE'||!p.photoId||p.virtualCopy!==false||!p.develop||!p.revision){state(item,'pending',p.status);return}
        if(!active()) return
        const copyId=token()
        state(item,'editing',null,copyId)
        try{
          const copy=await call({operation_id:copyId,photo_id:p.photoId,expected_revision:p.revision})
          if(copy.status!=='CREATED'||!copy.photoId||!copy.revision||!copy.virtualCopy||copy.masterId!==p.photoId) throw Error(copy.status)
          const pin={photo_id:copy.photoId,expected_revision:copy.revision}
          const before=await call(pin)
          if(!before.quality) throw Error(before.status)
          let checks:string[]=[]
          if(visual){
            const valid=()=>{
              current(grant,root)
              return trust(root,dir)===id && db.prepare('SELECT state FROM jobs WHERE id=?').get(key)?.state!=='cancelled'
            }
            const masks:Owned[]=[]
            let count=p.maskCount??0
            let round=0
            const ask=async(stage:'before'|'after'|'corrected',frame:typeof before)=>{
              if(!frame.image||!valid()) throw Error('REVIEW_INTERRUPTED')
              const reply=await question(key,id,{stage,index:item.n,name:basename(item.path),revision:pin.expected_revision,
                quality:frame.quality,round,masks,maskCount:count,allow:visual.allow,
                mask:masks.filter(m=>m.kind==='ai').length===1?masks.find(m=>m.kind==='ai')?.index:undefined,
                ...(stage==='before'?{styles:visual.styles,develop:p.develop}:{checks})},frame.image,valid)
              if(reply.action==='skip') throw Error('CLIENT_REVIEW')
              if(!valid()) throw Error('REVIEW_INTERRUPTED')
              return reply
            }
            const apply=async(change:{presetWire:string}|{ai:'subject'|'background'|'sky'}|
                {adjustment:{type:'mask',index:number,exposure:number}}|
                {gradient:'radial'|'linear'|'combined',points:number[],localExposure:number})=>{
              if(!valid()) throw Error('REVIEW_INTERRUPTED')
              const op=token()
              state(item,'editing',null,op)
              const changed=await call({...pin,operation_id:op,...change})
              if(changed.status!=='APPLIED'||!changed.revision||changed.photoId!==pin.photo_id) throw Error(changed.status)
              const read=await call('selection')
              if(read.photoId!==pin.photo_id||!read.virtualCopy||read.revision!==changed.revision) throw Error('READBACK_FAILED')
              pin.expected_revision=changed.revision
              const adding='ai' in change||'gradient' in change
              if(read.maskCount!==count+Number(adding)) throw Error('MASK_READBACK_FAILED')
              for(const prior of masks){
                const current=read.professional?.groups?.[prior.index-1]
                const exposure='adjustment' in change&&change.adjustment.index===prior.index?change.adjustment.exposure:prior.exposure
                if(!current||current.kind!==prior.kind||current.name!==prior.name||current.exposure!==exposure)
                  throw Error('MASK_READBACK_FAILED')
              }
              if('adjustment' in change&&read.professional?.groups?.[change.adjustment.index-1]?.exposure!==change.adjustment.exposure)
                throw Error('MASK_READBACK_FAILED')
              return read
            }
            const seen=new Set([before.sha256])
            let reply=await ask('before',before)
            while(reply.action==='edit'||reply.action==='correct'){
              const edit=plan(visual.styles,reply,visual.allow,masks,count)
              if(edit.wire) await apply({presetWire:edit.wire})
              for(const m of edit.masks){
                if('index' in m){
                  await apply({adjustment:{type:'mask',...m}})
                  masks.find(o=>o.index===m.index)!.exposure=m.exposure
                  continue
                }
                const ai='kind' in m
                const added=await apply(ai?{ai:m.kind}:m)
                const group=added.professional?.groups?.[count]
                if(added.maskCount!==count+1||group?.index!==count+1||group.kind!==(ai?'ai':m.gradient)||
                  (!ai&&group.exposure!==m.localExposure)) throw Error('MASK_READBACK_FAILED')
                count++
                if(ai){
                  await apply({adjustment:{type:'mask',index:count,exposure:m.exposure}})
                  group.exposure=m.exposure
                }
                masks.push(group)
              }
              const frame=await call(pin)
              if(!frame.quality||!frame.sha256||seen.has(frame.sha256)) throw Error('PREVIEW_UNVERIFIED')
              seen.add(frame.sha256)
              checks=regression(before.quality,frame.quality)
              reply=await ask(++round===1?'after':'corrected',frame)
            }
            if(!round||reply.action!=='accept'||!valid()) throw Error('REVIEW_INTERRUPTED')
          }else{
            const settings=tones(p.develop,before.quality)
            const edit=token()
            state(item,'editing',null,edit)
            const changed=await call({...pin,operation_id:edit,settings})
            if(changed.status!=='APPLIED'||!('revision' in changed)||!changed.revision) throw Error(changed.status)
            const read=await call('selection')
            if(!('photoId' in read)||read.photoId!==copy.photoId||read.revision!==changed.revision||!read.develop||
              Object.entries(settings).some(([k,v])=>read.develop![k as keyof typeof settings]!==v)) throw Error('READBACK_FAILED')
            pin.expected_revision=changed.revision
            const after=await call(pin)
            if(!after.quality||after.sha256===before.sha256) throw Error('PREVIEW_UNVERIFIED')
            checks=regression(before.quality,after.quality)
          }
          db.prepare('UPDATE items SET checks=? WHERE job=? AND n=?').run(checks.join(','),key,item.n)
          const op=token()
          state(item,'exporting',null,op)
          const out=await call({...pin,operation_id:op,export:true})
          if(out.status!=='EXPORTED') throw Error(out.status)
          verify(item,op)
        }catch(e){
          const code=e instanceof Error && /^[A-Z_]+$/.test(e.message)?e.message:'UNKNOWN'
          db.prepare("UPDATE items SET state='review',error=? WHERE job=? AND n=?").run(code,key,item.n)
          if(['REVIEW_INTERRUPTED','SESSION_CHANGED','TARGET_CHANGED','UNKNOWN','STALE_REVISION'].includes(code)) return
        }
        if(!active()) return
        current(grant,root)
        if(index+1<group.length && (await call('next')).status!=='ADVANCED') return
      }
    }
  }catch{finish='interrupted'}
  finally{
    try{db.prepare("UPDATE jobs SET pid=0,state=CASE WHEN state='running' THEN ? ELSE state END WHERE id=?").run(finish,key)}
    finally{db.close()}
  }
}
