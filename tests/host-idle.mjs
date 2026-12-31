// Manual macOS acceptance on a private Proof catalog and the isolated JPEG.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { join,dirname } from 'node:path'
import { readFileSync,realpathSync,writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { lab,version } from '../dist/bridge.js'
import { session } from '../dist/session.js'

const [action,seconds]=process.argv.slice(2)
const timeout=Number(seconds)*1000
assert.ok(['create','resume','expire'].includes(action))
assert.ok([1800000,18000].includes(timeout))
const out=process.env.READYPHOTO_OUTPUT
const grant=session()
assert.ok(grant.write && realpathSync(out).startsWith(lab+'/'))
assert.equal(grant.catalog,join(dirname(out),'catalog','Proof.lrcat'))
assert.equal(realpathSync(grant.catalog),grant.catalog)
assert.equal(grant.path,join(lab,'test','a','sample.jpg'))
const state=join(dirname(out),'last-work.json')
const client=new Client({name:'readyphoto-idle',version})
const pin=p=>({photo_id:p.photoId,expected_revision:p.revision})
const op=p=>({...pin(p),operation_id:randomBytes(16).toString('hex')})
async function call(name,args={},expected='SINGLE') {
  const result=await client.callTool({name,arguments:args})
  const data=JSON.parse(result.content[0].text)
  console.log(name,data.status,data.photoId??'',data.workingCopy??'')
  assert.equal(data.status,expected)
  return data
}
function renewed(previous) {
  const current=session()
  assert.equal(current.scope,grant.scope)
  assert.ok(current.end>previous && Math.abs(current.end-Date.now()-timeout)<2500)
  return current.end
}
try {
  await client.connect(new StdioClientTransport({command:process.env.READYPHOTO_BINARY,
    args:['--session-images'],env:{READYPHOTO_OUTPUT:out}}))
  assert.equal(client.getServerVersion().version,version)
  await call('get_status',{},'CONNECTED')
  assert.equal(session().end,grant.end)
  if(action==='expire') {
    await delay(Math.max(0,grant.end-Date.now()-3000))
    await call('get_selected_photos')
    const end=renewed(grant.end)
    await delay(Math.max(0,grant.end-Date.now()+800))
    await call('get_status',{},'CONNECTED')
    assert.equal(session().end,end)
    await delay(Math.max(0,end-Date.now()+1000))
    await call('get_status',{},'PLUGIN_DISCONNECTED')
    assert.equal(session().status,'PLUGIN_DISCONNECTED')
  } else {
    const selected=await call('get_selected_photos')
    let deadline=renewed(grant.end)
    let work=selected
    if(action==='create') {
      assert.equal(selected.workingCopy,false)
      work=await call('create_virtual_copy',op(selected),'CREATED')
      assert.equal(work.sourcePhotoId,selected.photoId)
    } else {
      const prior=JSON.parse(readFileSync(state,'utf8'))
      assert.ok(selected.virtualCopy && selected.workingCopy)
      assert.equal(selected.photoId,prior.photoId)
      assert.equal(selected.develop.exposure,prior.exposure)
      assert.notEqual(selected.revision,prior.revision)
      await call('apply_develop_settings',{...op(prior),settings:{exposure:0.1}},'STALE_REVISION')
      assert.equal(session().end,deadline)
    }
    const exposure=work.develop.exposure===0.23?0.34:0.23
    const updated=await call('apply_develop_settings',{...op(work),settings:{exposure}},'APPLIED')
    assert.deepEqual(updated.develop,{...work.develop,exposure})
    deadline=renewed(deadline)
    await call('render_preview',pin(updated),'RENDERED')
    deadline=renewed(deadline)
    await call('export_photos',op(updated),'EXPORTED')
    renewed(deadline)
    writeFileSync(state,JSON.stringify({photoId:updated.photoId,revision:updated.revision,exposure}),{mode:0o600})
  }
} finally {await client.close()}
