import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { realpathSync, mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import sharp from 'sharp'
import { version } from '../dist/bridge.js'
import { session, sourceBytes } from '../dist/session.js'

test('a local grant pins the application, expiry, file and original bytes',async t=>{
  const root=mkdtempSync(join(realpathSync(tmpdir()),'rp session-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const path=join(root,'照片.jpg')
  const data=await sharp({create:{width:5,height:4,channels:3,background:'red'}}).jpeg().toBuffer()
  const hash=createHash('sha256').update(data).digest('hex')
  writeFileSync(path,data)
  const grant=(v=version,end=Date.now()+500000)=>writeFileSync(join(root,'session'),
    [v,'16.0.0','read',end,join(root,'test.lrcat'),path,hash].join('\n'),{mode:0o600})
  assert.equal(session(root).status,'PLUGIN_DISCONNECTED')
  grant('0.1.0-other')
  assert.equal(session(root).status,'VERSION_MISMATCH')
  grant(version,Date.now()-1)
  assert.equal(session(root).status,'EXPIRED')
  grant()
  const s=session(root)
  assert.equal(s.status,'READY')
  assert.deepEqual(sourceBytes(s),data)
  writeFileSync(path,'changed')
  assert.throws(()=>sourceBytes(s),/SOURCE_CHANGED/)
  rmSync(path)
  symlinkSync(join(root,'session'),path)
  assert.throws(()=>sourceBytes(s))
})

import { operationStatus, journal } from '../dist/edits.js'
test('a persisted intent stays uncertain until a complete bounded receipt exists',t=>{
  const root=mkdtempSync(join(tmpdir(),'rp-log-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const id='d'.repeat(32)
  assert.equal(operationStatus(root,id).status,'NOT_FOUND')
  assert.throws(()=>operationStatus(root,'../session'))
  const target={photo_id:'1',expected_revision:'b'.repeat(64),operation_id:id}
  const intent=journal(root,target,()=>{})
  intent.begin()
  assert.equal(operationStatus(root,id).status,'UNKNOWN')
  intent.finish('CREATED 1 SINGLE a 3 1 0 0 0 0 0 0 '+'e'.repeat(64))
  intent.close()
  assert.equal(operationStatus(root,id).status,'CREATED')
  assert.equal(operationStatus(root,id).photoId,'3')
  assert.equal(journal(root,target,()=>{}).cached.split(' ')[0],'CREATED')
  assert.equal(journal(root,{...target,photo_id:'2'},()=>{}).cached,'OPERATION_CONFLICT')
})

import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
test('session tools require opt-in and reject paths, unknown fields and ungranted writes',async t=>{
  const home=mkdtempSync(join(tmpdir(),'rp-mode-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  for(const mode of ['--session','--session-edit']) {
    const client=new Client({name:'mcp-session',version})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js',mode],env:{HOME:home}}))
    try {
      const tools=(await client.listTools()).tools.map(t=>t.name)
      assert.equal(tools.includes('create_virtual_copy'),mode==='--session-edit')
      assert.ok(!tools.includes('render_preview'))
      assert.ok((await client.callTool({name:'get_selected_photos',arguments:{path:'bad'}})).isError)
      if(mode!=='--session-edit') continue
      const op={operation_id:'d'.repeat(32)}
      const status=async(name,args)=>JSON.parse((await client.callTool({name,arguments:args})).content[0].text).status
      assert.equal(await status('create_virtual_copy',{...op,photo_id:'1',expected_revision:'a'.repeat(64)}),'PLUGIN_DISCONNECTED')
      assert.equal(await status('get_operation',op),'NOT_FOUND')
    } finally {await client.close()}
  }
})

import { outputName,outputDir } from '../dist/export.js'
test('delivery keeps the original stem, avoids double suffixes and refuses redirected roots',t=>{
  assert.equal(outputName('旅行 001.JPG'),'旅行 001_Final.jpg')
  assert.equal(outputName('旅行 001_Final.jpeg'),'旅行 001_Final.jpg')
  const root=mkdtempSync(join(realpathSync(tmpdir()),'rp-out-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const redirect=join(root,'outside')
  symlinkSync(root,redirect)
  const old=process.env.READYPHOTO_OUTPUT
  try {
    process.env.READYPHOTO_OUTPUT=redirect
    assert.throws(()=>outputDir(root,{}))
    process.env.READYPHOTO_OUTPUT='relative'
    assert.throws(()=>outputDir(root,{}))
    process.env.READYPHOTO_OUTPUT=root
    assert.equal(outputDir(root,{}),root)
    process.env.READYPHOTO_OUTPUT=join(root,'locked')
    mkdirSync(process.env.READYPHOTO_OUTPUT,{mode:0o500})
    if(process.getuid?.()) assert.throws(()=>outputDir(root,{}))
  } finally {
    if(old===undefined) delete process.env.READYPHOTO_OUTPUT
    else process.env.READYPHOTO_OUTPUT=old
  }
})

import { probe } from '../dist/bridge.js'
import { existsSync, mkdirSync } from 'node:fs'

test('session recovers only expired requests and never retries a pending intent',async t=>{
  const root=mkdtempSync(join(realpathSync(tmpdir()),'rp-dead-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const path=join(root,'sample.jpg')
  writeFileSync(path,'x')
  writeFileSync(join(root,'session'),[version,'16.0.0','edit',Date.now()+500000,
    join(root,'a.lrcat'),path,createHash('sha256').update('x').digest('hex')].join('\n'))
  const grant=session(root)
  const req=join(root,'request'), id='f'.repeat(32)
  const args={photo_id:'1',expected_revision:'a'.repeat(64),operation_id:id}
  const log=journal(root,args,()=>{},grant.scope)
  log.begin()
  log.close()
  const request=end=>id+' '+end+' '+'c'.repeat(64)+' E '+grant.scope
  for(const raw of ['broken',request(Date.now()+30000)]) {
    writeFileSync(req,raw)
    assert.equal((await probe(root,50,'status',grant)).status,'BUSY')
    assert.ok(existsSync(req))
  }
  writeFileSync(req,request(Date.now()-60000))
  assert.equal((await probe(root,50,'status',grant)).status,'DISCONNECTED')
  assert.ok(!existsSync(req))
  assert.equal((await probe(root,50,args,grant)).status,'UNKNOWN')
  assert.equal(operationStatus(root,id).needsReview,true)
})

test('a damaged JPEG matching the grant cannot trigger host writes or create receipts',async t=>{
  const root=mkdtempSync(join(realpathSync(tmpdir()),'rp-corrupt-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const path=join(root,'damaged.jpg')
  const bytes=Buffer.from([0xff,0xd8,0xff,0xe1,0xff])
  writeFileSync(path,bytes)
  writeFileSync(join(root,'session'),[version,'16.0.0','edit',Date.now()+500000,
    join(root,'a.lrcat'),path,createHash('sha256').update(bytes).digest('hex')].join('\n'))
  const grant=session(root)
  const op={photo_id:'1',expected_revision:'a'.repeat(64),operation_id:'1'.repeat(32)}
  for(const action of [op,{...op,export:true},{...op,settings:{exposure:0.2}}]) {
    assert.equal((await probe(root,100,action,grant)).status,'INVALID_SOURCE')
    assert.equal(operationStatus(root,op.operation_id).status,'NOT_FOUND')
    assert.ok(!existsSync(join(root,'request')))
  }
})

test('selection and dispatch use the same strict JPEG decoder',async()=>{
  const {inspectSource}=await import('../dist/range.js')
  const jpeg=await sharp({create:{width:640,height:480,channels:3,background:'gray'}})
    .withMetadata({orientation:6}).jpeg({progressive:true}).toBuffer()
  const truncated=jpeg.subarray(0,Math.floor(jpeg.length*0.9))
  assert.equal((await sharp(truncated).metadata()).width,640)
  assert.equal((await inspectSource(truncated)).status,'INVALID_SOURCE')
  const png=await sharp(jpeg).png().toBuffer()
  assert.equal((await inspectSource(png)).status,'INVALID_SOURCE')
  const result=await inspectSource(jpeg)
  assert.equal(result.status,'OK')
  assert.deepEqual(result.size,{width:480,height:640})
  for(const hint of ['hdrgm:Version','MPF\0','urn:iso:std:iso:ts:21496:-1']) {
    const flagged=Buffer.concat([jpeg.subarray(0,2),Buffer.from([255,226,0,hint.length+2]),Buffer.from(hint),jpeg.subarray(2)])
    assert.equal((await inspectSource(flagged)).status,'UNSUPPORTED_HDR')
  }
})

test('idle renewal preserves identity, expires exactly and rejects inflated deadlines',t=>{
  const root=mkdtempSync(join(realpathSync(tmpdir()),'rp-idle-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const file=join(root,'session')
  const start=Date.now()
  const original=[version,'16.0.0','edit',start+1800000,join(root,'a.lrcat'),join(root,'a.jpg'),'a'.repeat(64)].join('\n')
  writeFileSync(file,original)
  const first=session(root)
  assert.equal(first.status,'READY')
  t.mock.timers.enable({apis:['Date'],now:start+1799999})
  writeFileSync(file,original+'\n'+(Date.now()+1800000))
  t.mock.timers.tick(1799999)
  assert.equal(session(root).scope,first.scope)
  t.mock.timers.tick(1)
  assert.equal(session(root).status,'EXPIRED')
  for(const end of [Date.now()+1810000,'NaN',start,Date.now()+'\n0']) {
    writeFileSync(file,original+'\n'+end)
    assert.equal(session(root).status,'INVALID_SESSION')
  }
})
