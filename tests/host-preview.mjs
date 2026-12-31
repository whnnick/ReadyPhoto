// Manual only. Select the adjusted fixture a virtual copy and enable lab edits and previews.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'

assert.equal(process.argv[2],'--create-lab-copy')
const client = new Client({name:'readyphoto-preview-check',version:'1'})
const target = p=>({photo_id:p.photoId,expected_revision:p.revision})
const edit = p=>({...target(p),operation_id:randomBytes(16).toString('hex')})
async function call(name,args={},expected='') {
  const start = Date.now()
  const result = await client.callTool({name,arguments:args})
  assert.ok(!result.isError,name)
  const p = JSON.parse(result.content[0].text)
  console.log(name,p.status,Date.now()-start,'ms')
  if (expected) assert.equal(p.status,expected)
  if (p.status!=='RENDERED') {
    assert.equal(result.content.length,1)
    return p
  }
  assert.deepEqual(target(p),args)
  assert.equal(p.source,'LrExportSession')
  const image=result.content[1]
  assert.equal(image.type,'image')
  assert.equal(image.mimeType,'image/png')
  const bytes=Buffer.from(image.data,'base64')
  assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256)
  const decoded=sharp(bytes)
  const meta=await decoded.metadata()
  assert.equal(meta.format,'png')
  assert.deepEqual([p.width,p.height],[meta.width,meta.height])
  assert.deepEqual([p.width,p.height],[768,1024])
  assert.ok(!meta.exif && !meta.xmp && !meta.iptc && !meta.orientation)
  const pixels=await decoded.greyscale().raw().toBuffer()
  const mean=pixels.reduce((sum,n)=>sum+n,0)/pixels.length
  console.log(p.width,p.height,'mean',mean.toFixed(3))
  return {pixels,mean}
}
const render=p=>call('render_preview',target(p),'RENDERED')
await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js','--lab-write-preview']}))
try {
  const status=await call('get_status',{},'CONNECTED')
  assert.equal(status.catalog,'M0_TEST')
  for (const tool of ['render_preview','apply_develop_settings']) assert.ok(status.capabilities.includes(tool))
  const source=await call('get_selection',{},'SINGLE')
  assert.ok(source.virtualCopy && source.source==='a')
  assert.deepEqual(source.develop,{exposure:0.35,contrast:11,highlights:-23,shadows:34,whites:7,blacks:-9})
  const reference=await render(source)
  const copy=await call('create_virtual_copy',edit(source),'CREATED')
  await call('render_preview',target(source),'TARGET_CHANGED')
  const base=await render(copy)
  let current=copy
  for (const exposure of [-1.65,1.35,0.35]) {
    const old=current
    current=await call('apply_develop_settings',{...edit(old),settings:{exposure}},'APPLIED')
    assert.equal(current.develop.exposure,exposure)
    await call('render_preview',target(old),'STALE_REVISION')
    const frame=await render(current)
    const delta=frame.pixels.reduce((n,v,i)=>n+Math.abs(v-base.pixels[i]),0)/frame.pixels.length
    console.log('EV',exposure,'mean absolute difference',delta.toFixed(3))
    if (exposure===0.35) assert.ok(delta<1)
    else assert.ok((frame.mean-base.mean)*Math.sign(exposure)>5)
  }
  assert.ok(Math.abs(reference.mean-base.mean)<1)
} finally {await client.close()}
