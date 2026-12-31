// Manual only. Requires the lab edit menu and a single adjusted virtual copy of fixture a.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

assert.equal(process.argv[2], '--create-lab-copy', 'Explicit lab write opt-in required')
const client = new Client({name:'readyphoto-edit-check',version:'1'})
const call = async (name,args={})=>{
  const result = await client.callTool({name,arguments:args})
  assert.ok(!result.isError, name)
  return JSON.parse(result.content[0].text)
}
const target = photo=>({
  operation_id:randomBytes(16).toString('hex'), photo_id:photo.photoId, expected_revision:photo.revision
})
const read = ()=>call('get_selection')
const copy = args=>call('create_virtual_copy',args)
const apply = args=>call('apply_develop_settings',args)

await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js','--lab-write']}))
try {
  const status = await call('get_status')
  assert.equal(status.catalog,'M0_TEST')
  assert.ok(status.capabilities.includes('apply_develop_settings'))
  const source = await read()
  assert.equal(source.status,'SINGLE')
  assert.equal(source.source,'a')
  assert.equal(source.virtualCopy,true)
  assert.match(source.revision,/^[0-9a-f]{64}$/)
  assert.deepEqual(source.develop,{exposure:0.35,contrast:11,highlights:-23,shadows:34,whites:7,blacks:-9})
  const request = target(source)
  const created = await copy(request)
  console.log('copy',created.status)
  assert.equal(created.status,'CREATED')
  assert.deepEqual(await copy(request),{...created,replayed:true})
  assert.equal(created.sourcePhotoId,source.photoId)
  assert.equal(created.masterId,source.masterId)
  assert.notEqual(created.photoId,source.photoId)
  assert.deepEqual(created.develop,source.develop)
  assert.equal((await copy(target(source))).status,'TARGET_CHANGED')
  let working = await read()
  assert.equal(working.photoId,created.photoId)
  assert.equal(working.revision,created.revision)
  const change = async settings=>{
    const previous = working
    const args = {...target(previous),settings}
    const result = await apply(args)
    console.log('apply',settings,result.status)
    assert.equal(result.status,'APPLIED')
    assert.deepEqual(await apply(args),{...result,replayed:true})
    assert.equal((await apply({...args,settings:{contrast:0}})).status,'OPERATION_CONFLICT')
    assert.equal(result.sourcePhotoId,source.photoId)
    assert.equal(result.masterId,source.masterId)
    assert.deepEqual(result.develop,{...previous.develop,...settings})
    working = await read()
    assert.equal(working.photoId,created.photoId)
    assert.equal(working.revision,result.revision)
    assert.notEqual(working.revision,previous.revision)
    assert.deepEqual(working.develop,result.develop)
    assert.equal((await apply({...target(previous),settings})).status,'STALE_REVISION')
  }
  await change({exposure:0.2})
  await change({exposure:0.5})
  for(const settings of [{exposure:6},{contrast:4,highlights:101},{blacks:3,mask:1}]) {
    const bad = await client.callTool({name:'apply_develop_settings',arguments:{...target(working),settings}})
    assert.ok(bad.isError)
    assert.deepEqual(await read(),working)
  }
  await change({exposure:-0.25,contrast:-12,highlights:-30,shadows:25,whites:8,blacks:-5})
  console.log('verified inheritance, absolute settings, stale revisions, input rejection and retries')
} finally {
  await client.close()
}
