// Manual macOS black box. Writes are limited to the isolated catalog and its JPEG fixture.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { lab, version } from '../dist/bridge.js'
import { session } from '../dist/session.js'

const action=process.argv[2]
assert.ok(['status','selection','--derive','--exercise','--deliver'].includes(action))
const modifying=action.startsWith('--')
const out=process.env.READYPHOTO_OUTPUT
const grant=session()
if(modifying) {
  assert.equal(grant.catalog,join(lab,'test','ReadyPhoto-M0.lrcat'))
  assert.equal(grant.path,join(lab,'test','a','sample.jpg'))
  assert.ok(realpathSync(out).startsWith(lab+'/'))
}
const binary=process.env.READYPHOTO_BINARY
const connect=async()=>{
  const client=new Client({name:'readyphoto-host',version})
  await client.connect(new StdioClientTransport({command:binary||process.execPath,
    args:[...(binary?[]:['dist/main.js']),modifying?'--session-images':'--session'],env:{...(out?{READYPHOTO_OUTPUT:out}:{}),...(binary?{PATH:'/usr/bin:/bin'}:{})}}))
  return client
}
let client=await connect()
const call=async(name,args={},expected)=>{
  const start=Date.now()
  const result=await client.callTool({name,arguments:args})
  assert.ok(!result.isError,name)
  const p=JSON.parse(result.content[0].text)
  console.log(name,p.status,Date.now()-start,p.photoId??'',p.changes??'')
  if(expected) assert.equal(p.status,expected)
  if(p.status==='RENDERED') {
    assert.equal(p.revision,args.expected_revision)
    const bytes=Buffer.from(result.content[1].data,'base64')
    assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256)
    const {data,info}=await sharp(bytes).greyscale().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height],[768,1024])
    const mean=data.reduce((a,v)=>a+v,0)/data.length
    console.log('preview mean',mean)
    return mean
  }
  return p
}
const pin=p=>({photo_id:p.photoId,expected_revision:p.revision})
const op=p=>({...pin(p),operation_id:randomBytes(16).toString('hex')})
const recover=async(id,expected)=>{
  await client.close()
  client=await connect()
  return call('get_operation',{operation_id:id},expected)
}
try {
  const status=await call('get_status')
  if(action!=='status') {
    const source=await call('get_selected_photos')
    if(source.status==='SINGLE') {
      assert.equal(status.catalog,source.catalog)
      assert.deepEqual(await call('get_develop_settings',pin(source),'SINGLE'),source)
    }
    if(modifying) {
      assert.equal(status.catalog,grant.scope)
      assert.equal(source.status,'SINGLE')
      let work=source
      if(action!=='--deliver') {
        assert.equal(source.workingCopy,false)
        if(!source.virtualCopy) await call('apply_develop_settings',{...op(source),settings:{exposure:0.2}},'READ_ONLY_TARGET')
        const request=op(source)
        const copy=await call('create_virtual_copy',request,'CREATED')
        assert.equal(copy.sourcePhotoId,source.photoId)
        assert.deepEqual(copy.develop,source.develop)
        assert.equal((await recover(request.operation_id,'CREATED')).photoId,copy.photoId)
        assert.deepEqual(await call('create_virtual_copy',request,'CREATED'),{...copy,replayed:true})
        work=await call('get_selected_photos',{},'SINGLE')
        assert.equal(work.photoId,copy.photoId)
        assert.equal(work.workingCopy,true)
        assert.equal(work.maskCount,source.maskCount)
        const adjust=async exposure=>{
          const args={...op(work),settings:{exposure}}
          const result=await call('apply_develop_settings',args,'APPLIED')
          assert.deepEqual(result.develop,{...work.develop,exposure})
          if(work.develop.exposure!==exposure) assert.deepEqual(result.changes,{exposure:{before:work.develop.exposure,after:exposure}})
          assert.equal((await recover(args.operation_id,'APPLIED')).revision,result.revision)
          assert.deepEqual(await call('apply_develop_settings',args,'APPLIED'),{...result,replayed:true})
          work=result
        }
        await adjust(work.develop.exposure===0.2?0.5:0.2)
        if(action==='--exercise') {
          if(work.develop.exposure!==0.2) await adjust(0.2)
          const old=pin(work)
          const before=await call('render_preview',old,'RENDERED')
          await adjust(0.5)
          await call('render_preview',old,'STALE_REVISION')
          const after=await call('render_preview',pin(work),'RENDERED')
          assert.ok(after>before)
        }
      }
      if(action!=='--derive') {
        const request=op(work)
        const result=await call('export_photos',request,'EXPORTED')
        assert.deepEqual([result.width,result.height],[4110,5480])
        const file=join(out,result.relativePath)
        assert.ok(realpathSync(file).startsWith(realpathSync(out)+'/'))
        assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),result.sha256)
        assert.equal((await recover(request.operation_id,'EXPORTED')).sha256,result.sha256)
        assert.deepEqual(await call('export_photos',request,'EXPORTED'),{...result,replayed:true})
      }
    }
  }
} finally {await client.close()}
