import test from 'node:test'
import assert from 'node:assert/strict'
import { realpathSync, mkdtempSync, writeFileSync, readFileSync, mkdirSync, symlinkSync, rmSync, linkSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { requestProject } from '../dist/project.js'
import { version } from '../dist/bridge.js'
import { session,digest } from '../dist/session.js'
import { deliver,exportReceipt } from '../dist/export.js'

import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

async function fixture(t) {
  const root=mkdtempSync(join(realpathSync(tmpdir()),'rp-project-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const project=join(root,'照片 调色')
  mkdirSync(project)
  const path=join(project,'雪.JPG')
  const data=await sharp({create:{width:8,height:4,channels:3,background:'red'}}).withIccProfile('srgb').jpeg().toBuffer()
  writeFileSync(path,data)
  return {root,project,path,data}
}

test('only an approved direct JPEG can trigger launch and a bounded project request',async t=>{
  const {root,project,path,data}=await fixture(t)
  let launches=0
  const ask=(p,started=false)=>requestProject(root,project,p,()=>started,()=>{launches++})
  const other=join(root,'雪.JPG'), alias=join(project,'alias.jpg')
  writeFileSync(other,data)
  symlinkSync(other,alias)
  writeFileSync(join(project,'bad.jpg'),'bad')
  linkSync(other,join(project,'hard.jpg'))
  for(const bad of [other,alias,join(project,'hard.jpg'),project+'/../雪.JPG',project+'/bad.jpg',project+'/bad.jpg\n']) {
    assert.notEqual((await ask(bad)).status,'CONFIRM_IN_LIGHTROOM')
    assert.ok(!existsSync(join(root,'project-request')))
  }
  assert.equal(launches,0)
  assert.equal((await ask(path)).status,'CONFIRM_IN_LIGHTROOM')
  const file=join(root,'project-request')
  const fields=readFileSync(file,'utf8').split('\n')
  assert.equal(fields[0],version)
  assert.equal(fields[2],path)
  assert.equal(fields[3],digest(data))
  assert.equal(launches,1)
  assert.equal((await ask(path)).status,'PROJECT_BUSY')
  rmSync(file)
  assert.equal((await ask(path,true)).status,'CONFIRM_IN_LIGHTROOM')
  assert.equal(launches,1)
})

test('project grants bind export to the approved folder and never overwrite earlier output', async t=>{
  const {root,project,path,data}=await fixture(t)
  const old=process.env.READYPHOTO_PROJECT
  t.after(()=>{if(old===undefined) delete process.env.READYPHOTO_PROJECT; else process.env.READYPHOTO_PROJECT=old})
  writeFileSync(join(root,'session'),[version,'16.0.0','project',Date.now()+600000,join(root,'a.lrcat'),path,digest(data)].join('\n'))
  process.env.READYPHOTO_PROJECT=root
  assert.equal(session(root).status,'PROJECT_MISMATCH')
  process.env.READYPHOTO_PROJECT=project
  const g=session(root)
  assert.equal(g.write,true)
  const target={photo_id:'2',expected_revision:'a'.repeat(64),operation_id:'b'.repeat(32),export:true}
  const run=async n=>{
    const folder=join(root,n)
    mkdirSync(folder)
    writeFileSync(join(folder,'a.jpg'),data)
    const raw=await deliver(root,folder,'EXPORT 2 '+target.expected_revision+' '+digest(data),target,g)
    return exportReceipt(raw,target,g)
  }
  for(const [name,grant,size] of [['untrusted',g,'8 4'],['mismatch',{...g,trustId:'1'.repeat(64)},'4 2']]){
    const folder=join(root,name)
    mkdirSync(folder)
    writeFileSync(join(folder,'a.jpg'),data)
    await assert.rejects(deliver(root,folder,'EXPORT 2 '+target.expected_revision+' '+digest(data)+' CROP '+size,target,grant))
    assert.equal(existsSync(join(project,'雪_Final.jpg')),false)
  }
  const first=await run('first')
  assert.equal(first.relativePath,'雪_Final.jpg')
  writeFileSync(join(project,first.relativePath),'older')
  const next=await run('second')
  assert.equal(readFileSync(join(project,first.relativePath),'utf8'),'older')
  assert.deepEqual(readFileSync(join(project,next.relativePath)),data)
  assert.deepEqual(readFileSync(path),data)
})

test('project tool requires both trusted configuration and edit mode over STDIO',async t=>{
  const {root,project}=await fixture(t)
  for(const [mode,configured] of [['--session',true],['--session-images',false],['--session-edit',true],['--session-images',true]]) {
    const client=new Client({name:'project',version})
    const env={HOME:root,READYPHOTO_PROJECT:configured?project:''}
    await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js',mode],env}))
    try {
      const enabled=configured && mode!=='--session'
      assert.equal((await client.listTools()).tools.some(x=>x.name==='open_project_photo'),enabled)
      if(enabled) {
        const call=args=>client.callTool({name:'open_project_photo',arguments:args})
        assert.ok((await call({path:'/outside.jpg',catalog:'bad'})).isError)
        assert.equal(JSON.parse((await call({path:'/outside.jpg'})).content[0].text).status,'INVALID_PROJECT_PATH')
      }
    } finally {await client.close()}
  }
})

test('launch failure, uncertain host state and existing sessions never create a proposal',async t=>{
  const {root,project,path,data}=await fixture(t)
  const ask=state=>requestProject(root,project,path,()=>state,()=>{throw Error()})
  assert.equal((await ask(false)).status,'LAUNCH_FAILED')
  assert.equal((await ask(undefined)).status,'HOST_UNAVAILABLE')
  writeFileSync(join(root,'session'),[version,'16.0.0','edit',Date.now()+600000,join(root,'a.lrcat'),path,digest(data)].join('\n'))
  assert.equal((await ask(true)).status,'END_CURRENT_SESSION')
  assert.ok(!existsSync(join(root,'project-request')))
})

for(const change of ['revoke','replace source','switch to identical file in another project']) {
  test('in-flight project delivery stops after '+change,async t=>{
    const {root,project,path,data}=await fixture(t)
    const other=join(root,'another')
    mkdirSync(other)
    const twin=join(other,'雪.JPG')
    writeFileSync(twin,data)
    const old=process.env.READYPHOTO_PROJECT
    t.after(()=>{if(old===undefined) delete process.env.READYPHOTO_PROJECT; else process.env.READYPHOTO_PROJECT=old})
    process.env.READYPHOTO_PROJECT=project
    const manifest=join(root,'session')
    const fields=[version,'16.0.0','project',Date.now()+600000,join(root,'a.lrcat'),path,digest(data)]
    writeFileSync(manifest,fields.join('\n'))
    const grant=session(root)
    assert.equal(grant.status,'READY')
    const stage=join(root,'stage')
    mkdirSync(stage)
    writeFileSync(join(stage,'a.jpg'),data)
    const target={photo_id:'2',expected_revision:'a'.repeat(64),operation_id:'c'.repeat(32),export:true}
    // deliver reads the source synchronously and then yields to decode the render.
    const pending=deliver(root,stage,'EXPORT 2 '+target.expected_revision+' '+digest(data),target,grant)
    if(change==='revoke') rmSync(manifest)
    else if(change==='replace source') writeFileSync(path,'replacement')
    else {
      process.env.READYPHOTO_PROJECT=other
      fields[5]=twin
      writeFileSync(manifest,fields.join('\n'))
      assert.equal(session(root).status,'READY')
    }
    await assert.rejects(pending,change==='replace source'?/SOURCE_CHANGED/:/SESSION_CHANGED/)
    for(const dir of [project,other]) {
      assert.ok(!existsSync(join(dir,'雪_Final.jpg')))
      assert.ok(!existsSync(join(dir,'batch-'+target.operation_id)))
    }
    assert.deepEqual(readFileSync(twin),data)
    assert.deepEqual(readFileSync(path),change==='replace source'?Buffer.from('replacement'):data)
  })
}

test('batch preflights all files, rejects aliases and binds ordered hashes before launch',async t=>{
  const {root,project,path,data}=await fixture(t)
  const other=join(project,'second.jpg'), file=join(root,'project-request')
  let launches=0
  const ask=paths=>requestProject(root,project,paths,()=>false,()=>launches++)
  writeFileSync(other,'broken')
  for(const paths of [[],[path,path],[path,other],[path,join(root,'outside.jpg')],Array(9).fill(path)]) {
    assert.notEqual((await ask(paths)).status,'CONFIRM_IN_LIGHTROOM')
    assert.ok(!existsSync(file))
  }
  assert.equal(launches,0)
  writeFileSync(other,data)
  assert.equal((await ask([path,other])).status,'CONFIRM_IN_LIGHTROOM')
  assert.deepEqual(readFileSync(file,'utf8').split('\n').slice(2),[path,digest(data),other,digest(data)])
  assert.equal(launches,1)
})

test('trust binds the original directory and catalog and survives only until revocation',async t=>{
  const {authorize,trust}=await import('../dist/trust.js')
  const {renameSync}=await import('node:fs')
  const {root,project,path,data}=await fixture(t)
  const catalog=join(root,'proof.lrcat')
  writeFileSync(catalog,'')
  authorize(root,project,catalog)
  const id=trust(root,project,catalog)
  assert.equal(id.length,64)
  assert.throws(()=>authorize(root,project,catalog))
  assert.throws(()=>trust(root,project,join(root,'other.lrcat')))
  renameSync(project,project+'-old')
  mkdirSync(project)
  writeFileSync(path,data)
  assert.equal((await requestProject(root,project,path,()=>true)).status,'TRUST_MISMATCH')
  assert.ok(!existsSync(join(root,'project-request')))
  rmSync(project,{recursive:true})
  renameSync(project+'-old',project)
  assert.equal(trust(root,project,catalog),id)
  renameSync(catalog,catalog+'.old')
  writeFileSync(catalog,'')
  assert.throws(()=>trust(root,project,catalog))
  rmSync(join(root,'trusted-project'))
  assert.equal(trust(root,project),undefined)
})

test('trusted session requires a live grant for this catalog and refuses linked inputs',async t=>{
  const {authorize,trust}=await import('../dist/trust.js')
  const {root,project,path,data}=await fixture(t)
  const old=process.env.READYPHOTO_PROJECT
  t.after(()=>{if(old===undefined) delete process.env.READYPHOTO_PROJECT; else process.env.READYPHOTO_PROJECT=old})
  process.env.READYPHOTO_PROJECT=project
  const catalog=join(root,'proof.lrcat')
  writeFileSync(catalog,'')
  authorize(root,project,catalog)
  const id=trust(root,project)
  const alias=join(project,'link.jpg')
  symlinkSync(path,alias)
  assert.equal((await requestProject(root,project,alias,()=>true)).status,'INVALID_SOURCE')
  const manifest=join(root,'session')
  writeFileSync(manifest,[version,'16.0.0','batch-1-2@'+id,Date.now()+600000,catalog,path,digest(data)].join('\n'))
  assert.equal(session(root).trustId,id)
  rmSync(join(root,'trusted-project'))
  assert.equal(session(root).status,'TRUST_MISMATCH')
  authorize(root,project,catalog)
  assert.equal(session(root).status,'TRUST_MISMATCH')
})

test('trusted reopen waits for a fresh scope and never launches an already running host',async t=>{
  const {authorize,trust}=await import('../dist/trust.js')
  const {root,project,path,data}=await fixture(t)
  const old=process.env.READYPHOTO_PROJECT
  t.after(()=>{if(old===undefined) delete process.env.READYPHOTO_PROJECT; else process.env.READYPHOTO_PROJECT=old})
  process.env.READYPHOTO_PROJECT=project
  const catalog=join(root,'proof.lrcat')
  writeFileSync(catalog,'')
  authorize(root,project,catalog)
  const id=trust(root,project)
  const issue=end=>writeFileSync(join(root,'session'),[version,'16.0.0','project@'+id,end,catalog,path,digest(data)].join('\n'))
  issue(Date.now()+100000)
  const pending=join(root,'trusted-request')
  const timer=setInterval(()=>{
    if(!existsSync(pending)) return
    clearInterval(timer)
    assert.deepEqual(readFileSync(pending,'utf8').split('\n').slice(2),[path,digest(data)])
    issue(Date.now()+500000)
    rmSync(pending)
  },30)
  t.after(()=>clearInterval(timer))
  const result=await requestProject(root,project,path,()=>true,()=>assert.fail('unexpected launch'))
  assert.equal(result.status,'PROJECT_READY')
  assert.ok(!existsSync(join(root,'project-request')))
})

test('16-photo batches require durable project trust and valid two-digit positions',async t=>{
  const {authorize,trust}=await import('../dist/trust.js')
  const {root,project,data}=await fixture(t)
  const paths=Array.from({length:16},(_,i)=>join(project,'p'+i+'.jpg'))
  for(const path of paths) writeFileSync(path,data)
  const catalog=join(root,'proof.lrcat')
  writeFileSync(catalog,'')
  const old=process.env.READYPHOTO_PROJECT
  t.after(()=>{if(old===undefined) delete process.env.READYPHOTO_PROJECT;else process.env.READYPHOTO_PROJECT=old})
  process.env.READYPHOTO_PROJECT=project
  assert.equal((await requestProject(root,project,paths,()=>true)).status,'INVALID_PROJECT_PATH')
  authorize(root,project,catalog)
  const id=trust(root,project)
  const issue=mode=>writeFileSync(join(root,'session'),[version,'16.0.0',mode,Date.now()+500000,catalog,paths[0],digest(data)].join('\n'))
  const pending=join(root,'trusted-request')
  const timer=setInterval(()=>{
    if(!existsSync(pending)) return
    clearInterval(timer)
    assert.equal(readFileSync(pending,'utf8').split('\n').length,34)
    issue('batch-1-16@'+id)
    rmSync(pending)
  },30)
  t.after(()=>clearInterval(timer))
  assert.equal((await requestProject(root,project,paths,()=>true)).status,'PROJECT_READY')
  issue('batch-16-16@'+id)
  assert.deepEqual(session(root).batch,{index:16,total:16})
  for(const mode of ['batch-16-16','batch-17-17@'+id,'batch-16-10@'+id,'batch-01-16@'+id]){
    issue(mode)
    assert.equal(session(root).status,'INVALID_SESSION')
  }
})
