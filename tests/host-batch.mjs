// Manual, macOS only. Requires an already staged isolated Proof catalog.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {readFileSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {lab,version} from '../dist/bridge.js'
import {session,digest} from '../dist/session.js'

const action=process.argv[2]
const trusted=action?.startsWith('trusted-')
const full=trusted||action==='open-full'||action==='run-full'
const root=join(lab,trusted?'accept.R3':full?'accept.R2':'accept.B6'),catalog=join(root,'catalog','Proof.lrcat'),project=join(root,'project')
const names=['ski','light','dark']
if(full) names.push('four','five','six','seven','eight')
const paths=names.map(n=>join(project,n+'.jpg'))
assert.equal(process.platform,'darwin')
assert.equal(realpathSync(catalog),catalog)
assert.equal(realpathSync(process.env.READYPHOTO_PROJECT),project)
assert.equal(execFileSync('/usr/bin/defaults',['read','com.adobe.LightroomClassicCC7','libraryToLoad20'],{encoding:'utf8'}).trim(),catalog)
const prefs=join(homedir(),'Library/Application Support/Adobe/Lightroom/Preferences','Lightroom Classic CC 7 Startup Preferences.agprefs')
assert.equal(readFileSync(prefs,'utf8').split(catalog).length,3)
let client,transport
async function connect() {
  client=new Client({name:'batch-proof',version})
  transport=new StdioClientTransport({command:process.env.READYPHOTO_BINARY,args:['--session-images'],env:{READYPHOTO_PROJECT:project}})
  await client.connect(transport)
  assert.equal(client.getServerVersion().version,version)
}
const pin=p=>({photo_id:p.photoId,expected_revision:p.revision})
const op=p=>({...pin(p),operation_id:randomBytes(16).toString('hex')})
async function call(name,args={},expected='SINGLE') {
  const r=await client.callTool({name,arguments:args})
  assert.ok(!r.isError,r.content[0].text)
  const data=JSON.parse(r.content[0].text)
  console.log(Date.now(),name,data.status,data.photoId??'',data.batch?.index??'')
  assert.equal(data.status,expected)
  if(name==='render_preview') return digest(Buffer.from(r.content[1].data,'base64'))
  return data
}
async function processFile(i) {
  const source=await call('get_selected_photos')
  assert.equal(source.fileName,names[i]+'.jpg')
  assert.deepEqual(source.batch,{index:i+1,total:names.length})
  assert.equal(source.virtualCopy,false)
  const gradient=['radial','linear','combined'][i%3]
  const points=[[20,15,75,80],[15,10,35,60],[15,20,80,85,10,10,40,70]][i%3]
  const recipe={gradient,points,localExposure:0.45}
  await call('apply_gradient',{...op(source),...recipe},'READ_ONLY_TARGET')
  const copy=await call('create_virtual_copy',op(source),'CREATED')
  const tone=await call('apply_develop_settings',{...op(copy),settings:{exposure:(i+1)/10}},'APPLIED')
  const before=await call('render_preview',pin(tone),'RENDERED')
  const create={...op(tone),...recipe}
  await call('apply_gradient',create,'APPLIED')
  const applied=await call('get_selected_photos')
  assert.deepEqual(applied.gradients,[{kind:gradient,maskId:create.operation_id,localExposure:0.45}])
  assert.equal((await call('apply_gradient',create,'APPLIED')).replayed,true)
  const after=await call('render_preview',pin(applied),'RENDERED')
  assert.notEqual(before,after)
  const updated=await call('apply_gradient',{...op(applied),gradient:create.operation_id,localExposure:-0.35},'APPLIED')
  const checked=await call('get_develop_settings',pin(updated))
  assert.equal(checked.gradients[0].localExposure,-0.35)
  assert.notEqual(await call('render_preview',pin(updated),'RENDERED'),after)
  const request=op(updated)
  const output=await call('export_photos',request,'EXPORTED')
  if(full && i===3) {
    // Kill only the test server we just spawned, between files.
    const closed=new Promise(resolve=>{client.onclose=resolve})
    assert.ok(transport.pid>1)
    process.kill(transport.pid,'SIGKILL')
    await closed
    await connect()
    const resumed=await call('get_selected_photos')
    assert.deepEqual(pin(resumed),pin(updated))
    assert.deepEqual(resumed.batch,source.batch)
    const replay=await call('export_photos',request,'EXPORTED')
    assert.equal(replay.replayed,true)
    assert.equal(replay.sha256,output.sha256)
  }
  assert.equal(output.relativePath,names[i]+'_Final.jpg')
  assert.equal(digest(readFileSync(join(project,output.relativePath))),output.sha256)
  assert.deepEqual([output.width,output.height],[source.width,source.height])
  const next={expected_scope:source.catalog}
  if(i===names.length-1) await call('next_project_photo',next,'BATCH_COMPLETE')
  else {
    const selected=await call('next_project_photo',next)
    assert.equal(selected.batch.index,i+2)
    await call('next_project_photo',next,'SESSION_CHANGED')
    await call('apply_develop_settings',{...op(updated),settings:{exposure:1}},'TARGET_CHANGED')
  }
}
try {
  await connect()
  if(action==='trusted-single') {
    await call('open_project_photo',{path:paths[0]},'PROJECT_READY')
    const first=await call('get_selected_photos')
    assert.ok(first.trustedProject && first.fileName==='ski.jpg' && !first.virtualCopy)
  }
  else if(action==='trusted-batch') {
    await call('open_project_batch',{paths},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    for(let i=0;i<names.length;i++) await processFile(i)
  }
  else if(action==='open'||action==='open-full') await call('open_project_batch',{paths},'CONFIRM_IN_LIGHTROOM')
  else {
    assert.equal(session().catalog,catalog)
    assert.equal(session().project,project)
    if(action==='run'||action==='run-full') for(let i=0;i<names.length;i++) await processFile(i)
    else {
      assert.equal(action,'inherit')
      const source=await call('get_selected_photos')
      assert.ok(source.workingCopy && source.batch.index===3 && source.maskCount===1)
      const copy=await call('create_virtual_copy',op(source),'CREATED')
      const inherited=source.gradients[0].maskId
      await call('apply_gradient',{...op(copy),gradient:inherited,localExposure:0.5},'INVALID_SETTINGS')
      const applied=await call('apply_gradient',{...op(copy),gradient:'radial',points:[10,30,75,90],localExposure:0.55},'APPLIED')
      const final=await call('get_develop_settings',pin(applied))
      assert.equal(final.maskCount,2)
      assert.equal(final.gradients.length,1)
      assert.notEqual(final.gradients[0].maskId,inherited)
      await call('render_preview',pin(final),'RENDERED')
    }
  }
} finally {await client.close()}
