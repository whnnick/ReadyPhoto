// Manual only. Select the adjusted mask-free lab copy and authorize mask copies and previews.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'

assert.ok(['--create-lab-copies','--check-reopened','--derive-reopened'].includes(process.argv[2]))
const client=new Client({name:'readyphoto-mask-check',version:'1'})
const target=p=>({photo_id:p.photoId,expected_revision:p.revision})
const edit=p=>({...target(p),operation_id:randomBytes(16).toString('hex')})
async function call(name,args={},status='SINGLE') {
  const result=await client.callTool({name,arguments:args})
  assert.ok(!result.isError,name)
  const p=JSON.parse(result.content[0].text)
  assert.equal(p.status,status,name+' returned '+p.status)
  if (status!=='RENDERED') return p
  assert.deepEqual(target(p),args)
  const {data,info}=await sharp(Buffer.from(result.content[1].data,'base64')).greyscale().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height],[768,1024])
  return [100,512,920].map(y=>{
    let sum=0
    for (let j=y-32;j<y+32;j++) for (let x=352;x<416;x++) sum+=data[j*768+x]
    return sum/4096
  })
}
const read=()=>call('get_selection')
const render=p=>call('render_preview',target(p),'RENDERED')
const copy=p=>call('create_virtual_copy',edit(p),'CREATED')
const kinds=['radial','linear','combined']
await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js','--lab-masks']}))
try {
  const status=await call('get_status',{},'CONNECTED')
  assert.ok(status.capabilities.includes('apply_lab_mask'))
  const source=await read()
  assert.ok(source.virtualCopy && source.source==='a' && source.develop.exposure===0.35)
  if (process.argv[2]!=='--create-lab-copies') {
    assert.deepEqual(source.masks.map(m=>m.kind),kinds)
    assert.ok(source.masks.every(m=>m.localExposure===0.25))
    await call('apply_lab_mask',{...edit(source),mask:source.masks[0].maskId,localExposure:-0.25},'READ_ONLY_TARGET')
    const before=await render(source)
    console.log('reopened',before)
    if (process.argv[2]==='--derive-reopened') {
      const child=await copy(source)
      const inherited=await read()
      assert.equal(inherited.photoId,child.photoId)
      assert.deepEqual(inherited.masks,source.masks)
      await call('apply_lab_mask',{...edit(inherited),mask:source.masks[0].maskId,localExposure:-0.25},'APPLIED')
      const updated=await read()
      assert.deepEqual(updated.masks,[{...source.masks[0],localExposure:-0.25},...source.masks.slice(1)])
      const after=await render(updated)
      console.log('derived',after)
      assert.ok(Math.abs(after[0]-before[0])<1 && after[1]<before[1]-2 && Math.abs(after[2]-before[2])<1)
    }
  } else {
    assert.deepEqual(source.masks,[])
    await call('apply_lab_mask',{...edit(source),mask:'radial',localExposure:-0.25},'READ_ONLY_TARGET')
    let work=await copy(source)
    let before=await render(work)
    console.log('baseline',before)
    const expected=[]
    for (const value of [-0.25,0.25]) for (const [index,kind] of kinds.entries()) {
      const mask=value<0?kind:expected[index].maskId
      const args={...edit(work),mask,localExposure:value}
      console.log(kind,value)
      const applied=await call('apply_lab_mask',args,'APPLIED')
      assert.deepEqual(await call('apply_lab_mask',args,'APPLIED'),{...applied,replayed:true})
      await call('apply_lab_mask',{...args,operation_id:edit(work).operation_id},'STALE_REVISION')
      expected[index]={kind,maskId:value<0?args.operation_id:mask,localExposure:value}
      work=await read()
      assert.equal(work.revision,applied.revision)
      assert.deepEqual(work.masks,expected)
      assert.deepEqual(work.develop,source.develop)
      const after=await render(work)
      const delta=after.map((n,i)=>n-before[i])
      console.log('top, center, bottom',after,'delta',delta)
      assert.ok(Math.abs(delta[2])<1)
      for (const [i,excluded] of ['radial','linear'].entries())
        assert.ok(kind===excluded ? Math.abs(delta[i])<1 : delta[i]*Math.sign(value)>2)
      before=after
      if (value<0 && index===0) {
        const child=await copy(work)
        assert.equal(child.sourcePhotoId,work.photoId)
        work=await read()
        assert.deepEqual(work.masks,expected)
        assert.deepEqual(await render(work),before)
      }
    }
  }
} finally {await client.close()}
