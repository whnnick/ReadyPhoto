// Manual BB-03/08/10 checks in a disposable catalog under the private lab.
import assert from 'node:assert/strict'
import { randomBytes,createHash } from 'node:crypto'
import { readFileSync,realpathSync,readdirSync } from 'node:fs'
import { join,dirname } from 'node:path'
import sharp from 'sharp'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { lab,version } from '../dist/bridge.js'
import { session,workspace } from '../dist/session.js'

const grant=session()
const out=process.env.READYPHOTO_OUTPUT
const action=process.argv[2]
assert.ok(['derive','reject','hdr','damaged','redirect'].includes(action))
assert.ok(grant.write)
assert.ok(realpathSync(grant.catalog).startsWith(lab+'/'))
assert.ok(realpathSync(grant.path).startsWith(lab+'/'))
assert.equal(grant.catalog,join(dirname(out),'catalog','Proof.lrcat'))
assert.ok(realpathSync(out).startsWith(lab+'/'))
const binary=process.env.READYPHOTO_BINARY
const transport=new StdioClientTransport({command:binary||process.execPath,
  args:[...(binary?[]:['dist/main.js']),'--session-edit'],env:{READYPHOTO_OUTPUT:out},stderr:'pipe'})
const client=new Client({name:'readyphoto-boundaries',version})
let log=''
transport.stderr.on('data',chunk=>{log+=chunk})
const clean=text=>{
  for(const privateValue of [lab,workspace,out,grant.path,grant.catalog,'/9j/','iVBORw0KGgo'])
    assert.ok(!text.includes(privateValue),'sensitive response or log')
}
const op=p=>({operation_id:randomBytes(16).toString('hex'),photo_id:p.photoId,expected_revision:p.revision})
async function call(name,args,expected) {
  const r=await client.callTool({name,arguments:args})
  clean(JSON.stringify(r))
  assert.ok(!r.isError && r.content.every(part=>part.type==='text'))
  const p=JSON.parse(r.content[0].text)
  console.log(name,p.status,p.photoId??'',p.maskCount??'')
  assert.equal(p.status,expected)
  return p
}
try {
  await client.connect(transport)
  const tools=(await client.listTools()).tools
  assert.ok(!tools.some(t=>t.name==='render_preview'))
  for(const [name,args] of [['render_preview',{}],['unknown_command',{}],['get_selected_photos',{path:'../escape'}]]) {
    if(name!=='get_selected_photos') {
      await assert.rejects(client.callTool({name,arguments:args}),error=>{
        clean(error.message)
        return error.code===-32602
      })
      continue
    }
    const r=await client.callTool({name,arguments:args})
    assert.ok(r.isError)
    clean(JSON.stringify(r))
  }
  const source=await call('get_selected_photos',{},action==='damaged'?'INVALID_SOURCE':'SINGLE')
  if(action==='derive') {
    assert.equal(source.workingCopy,false)
    const copy=await call('create_virtual_copy',op(source),'CREATED')
    assert.equal(copy.sourcePhotoId,source.photoId)
    const work=await call('get_selected_photos',{},'SINGLE')
    assert.ok(work.workingCopy && work.virtualCopy && work.photoId===copy.photoId)
    assert.deepEqual(work.develop,source.develop)
    assert.equal(work.maskCount,source.maskCount)
    const exposure=source.develop.exposure===0.25?0.3:0.25
    const changed=await call('apply_develop_settings',{...op(work),settings:{exposure}},'APPLIED')
    assert.deepEqual(changed.develop,{...source.develop,exposure})
    const request=op(changed)
    const receipt=await call('export_photos',request,'EXPORTED')
    const path=realpathSync(join(out,receipt.relativePath))
    assert.ok(path.startsWith(realpathSync(out)+'/'))
    const data=readFileSync(path)
    const meta=await sharp(data).metadata()
    assert.deepEqual([meta.width,meta.height],[source.width,source.height])
    assert.equal(createHash('sha256').update(data).digest('hex'),receipt.sha256)
    clean(readFileSync(join(workspace,'operation-'+request.operation_id+'.m05'),'utf8'))
    console.log('verified',meta.width,meta.height)
  } else {
    const status={reject:'READ_ONLY_TARGET',hdr:'UNSUPPORTED_HDR',damaged:'INVALID_SOURCE',redirect:'OUTPUT_UNAVAILABLE'}[action]
    const snapshot=readdirSync(out)
    const request=op(action==='damaged'?{photoId:'1',revision:'a'.repeat(64)}:source)
    await call('export_photos',request,status)
    assert.deepEqual(readdirSync(out),snapshot)
  }
} finally {
  await client.close()
  clean(log)
  console.log('stderr bytes',log.length)
}
