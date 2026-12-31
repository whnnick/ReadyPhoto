// Manual only. Start on the three-gradient fixture in Library.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { checkRegions } from './ai-regions.mjs'
import sharp from 'sharp'

const kind=process.argv[3]
assert.ok(['--create-lab-copy','--check-reopened','--derive-reopened'].includes(process.argv[2]))
assert.ok(['subject','background','sky'].includes(kind))
const client=new Client({name:'readyphoto-ai-check',version:'1'})
const target=p=>({photo_id:p.photoId,expected_revision:p.revision})
const edit=p=>({...target(p),operation_id:randomBytes(16).toString('hex')})
async function call(name,args={},status='SINGLE') {
  const start=Date.now()
  const result=await client.callTool({name,arguments:args})
  assert.ok(!result.isError,name)
  const p=JSON.parse(result.content[0].text)
  console.log(name,p.status,Date.now()-start)
  assert.equal(p.status,status)
  if (status!=='RENDERED') return p
  assert.deepEqual(target(p),args)
  const pixels=await sharp(Buffer.from(result.content[1].data,'base64')).greyscale().raw().toBuffer()
  assert.equal(pixels.length,768*1024)
  return pixels
}
const read=()=>call('get_selection')
const render=p=>call('render_preview',target(p),'RENDERED')
const apply=async (photo,ai)=>{
  const args={...edit(photo),ai}
  const result=await call('apply_lab_ai_mask',args,'APPLIED')
  assert.deepEqual(await call('apply_lab_ai_mask',args,'APPLIED'),{...result,replayed:true})
  const after=await read()
  assert.equal(after.revision,result.revision)
  assert.deepEqual(after.masks.slice(0,3),photo.masks.slice(0,3))
  assert.deepEqual(after.develop,photo.develop)
  return after
}
await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js','--lab-ai']}))
try {
  assert.ok((await call('get_status',{},'CONNECTED')).capabilities.includes('apply_lab_ai_mask'))
  const source=await read()
  assert.ok(source.virtualCopy && source.source==='a')
  assert.equal(source.masks.length,process.argv[2]==='--create-lab-copy'?3:4)
  await call('apply_lab_ai_mask',{...edit(source),ai:source.masks[3]?.maskId??kind},'READ_ONLY_TARGET')
  const base=await render(source)
  if (process.argv[2]==='--check-reopened') {
    assert.equal(source.masks[3].kind,kind)
    assert.equal(source.masks[3].localExposure,-0.25)
  } else {
    const child=await call('create_virtual_copy',edit(source),'CREATED')
    let work=await read()
    assert.equal(work.photoId,child.photoId)
    assert.deepEqual(work.masks,source.masks)
    if (work.masks.length===3) work=await apply(work,kind)
    const ai=work.masks[3]
    assert.equal(ai.kind,kind)
    assert.equal(ai.localExposure,0)
    const neutral=await render(work)
    const mae=neutral.reduce((n,v,i)=>n+Math.abs(v-base[i]),0)/base.length
    assert.ok(mae<1)
    const updated=await apply(work,ai.maskId)
    assert.deepEqual(updated.masks[3],{...ai,localExposure:-0.25})
    await call('apply_lab_ai_mask',{...edit(work),ai:ai.maskId},'STALE_REVISION')
    const after=await render(updated)
    console.log(kind,'neutral MAE',mae)
    checkRegions(kind,neutral,after)
  }
} finally {await client.close()}
