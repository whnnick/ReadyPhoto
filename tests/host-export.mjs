// Manual only. Requires the adjusted lab virtual copy and the export-only Library menu.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { lab } from '../dist/bridge.js'
import sharp from 'sharp'

assert.equal(process.argv[2],'--export-lab-copy')
let transport
const start = async ()=>{
  const client = new Client({name:'readyphoto-export-check',version:'1'})
  transport=new StdioClientTransport({command:process.execPath,args:['dist/main.js','--lab-export']})
  await client.connect(transport)
  return client
}
let client = await start()
async function call(name,args={},status) {
  const begin=Date.now()
  const reply=await client.callTool({name,arguments:args})
  assert.ok(!reply.isError)
  assert.equal(reply.content.length,1)
  const result=JSON.parse(reply.content[0].text)
  console.log(name,result.status,Date.now()-begin,'ms')
  assert.equal(result.status,status)
  return result
}
const id=()=>randomBytes(16).toString('hex')
const digest=file=>createHash('sha256').update(readFileSync(join(lab,file))).digest('hex')
const inventory=()=>readdirSync(join(lab,'exports'),{recursive:true}).sort()
try {
  const status=await call('get_status',{},'CONNECTED')
  assert.deepEqual(status.capabilities,['get_status','get_selection','export_photos'])
  const p=await call('get_selection',{},'SINGLE')
  assert.ok(p.virtualCopy && p.source==='a')
  assert.equal(p.develop.exposure,0.35)
  const args={photo_id:p.photoId,expected_revision:p.revision,operation_id:id()}
  const stale={...args,expected_revision:'0'.repeat(64),operation_id:id()}
  await call('export_photos',stale,'STALE_REVISION')
  // Discard the response at the client transport boundary, then replace both processes.
  const receive=transport.onmessage
  let dropped=false
  transport.onmessage=message=>{
    if (message.result?.content) {
      dropped=true
      void client.close()
    } else receive(message)
  }
  await assert.rejects(client.callTool({name:'export_photos',arguments:args}))
  assert.ok(dropped)
  const files=inventory()
  await client.close()
  client=await start()
  const first=await call('export_photos',args,'EXPORTED')
  assert.equal(first.replayed,true)
  assert.equal(first.operationId,args.operation_id)
  await call('export_photos',{...args,expected_revision:stale.expected_revision},'OPERATION_CONFLICT')
  assert.deepEqual(inventory(),files)
  const prior=digest(first.relativePath)
  const second=await call('export_photos',{...args,operation_id:id()},'EXPORTED')
  assert.notEqual(second.relativePath,first.relativePath)
  assert.equal(digest(first.relativePath),prior)
  assert.match(second.relativePath,/^exports\/batch-[0-9a-f]{32}\/sample_Final\.jpg$/)
  for (const result of [first,second]) {
    assert.equal(result.sha256,digest(result.relativePath))
    const image=sharp(join(lab,result.relativePath))
    const meta=await image.metadata()
    assert.deepEqual([meta.format,meta.width,meta.height],['jpeg',4110,5480])
    assert.equal(meta.orientation??1,1)
    assert.ok(meta.icc)
    console.log(meta.width,meta.height,'mean', (await image.greyscale().raw().toBuffer()).reduce((s,v)=>s+v,0)/(meta.width*meta.height))
  }
  assert.deepEqual(await call('get_selection',{},'SINGLE'),p)
} finally {await client.close()}
