// Run against an extracted executable. Only the harness has access to developer tools.
import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import sharp from 'sharp'
import { version, prepare } from '../dist/bridge.js'

const command=resolve(process.argv[2])
const home=mkdtempSync(join(tmpdir(),'隔离 lab-'))
const root=join(home,'.readyphoto-m0')
const jpg=await sharp({create:{width:16,height:8,channels:3,background:'blue'}})
  .withIccProfile('srgb').jpeg().toBuffer()
const target={photo_id:'2',expected_revision:'a'.repeat(64),operation_id:'b'.repeat(32)}

// Simulate only the Lightroom side of a signed export, including the native JPEG handoff.
async function fixture() {
  const file=join(root,'request')
  for(let n=0;n<300 && !existsSync(file);n++) await delay(10)
  const [id,end,key,kind]=readFileSync(file,'utf8').split(' ')
  assert.equal(kind,'E')
  const mac=s=>createHmac('sha256',key).update(s).digest('hex')
  const rx=createServer(),tx=createServer()
  const peers=[]
  try {
    for(const server of [rx,tx]) {
      server.on('connection',s=>{peers.push(s);s.setTimeout(5000,()=>s.destroy())})
      server.listen(0,'127.0.0.1')
      await once(server,'listening')
    }
    const ports=rx.address().port+' '+tx.address().port
    const session='RP1 '+id+' '+end+' '+ports
    const options={signal:AbortSignal.timeout(5000)}
    const connected=Promise.all([once(rx,'connection',options),once(tx,'connection',options)])
    writeFileSync(join(root,id+'.ports'),ports+' '+mac('ports '+session))
    const [[input],[output]]=await connected
    output.write(mac('ready '+session+' '+version)+'\n')
    let frame=''
    for await (const chunk of input.iterator({destroyOnReturn:false})) {
      frame+=chunk
      if(frame.endsWith('\n')) break
    }
    const request='export '+target.operation_id+' 2 '+target.expected_revision+' '+session+' '+frame.slice(1,33)
    assert.equal(frame.slice(34,98),mac(request))
    const payload='EXPORT 2 '+target.expected_revision+' '+createHash('sha256').update(jpg).digest('hex')
    writeFileSync(join(root,'export-'+id,'sample.jpg'),jpg)
    output.write(payload+' '+mac('reply '+request+' '+version+' '+payload)+'\n')
    await once(output,'close')
  } finally {
    peers.forEach(s=>s.destroy())
    rx.close()
    tx.close()
  }
}

try {
  for(const args of [[],['--lab-export']]) {
    const client=new Client({name:'packaged-test',version})
    const env={HOME:home,USERPROFILE:home,PATH:process.platform==='win32'?join(process.env.SystemRoot,'System32'):'/usr/bin:/bin'}
    await client.connect(new StdioClientTransport({command,args,env,cwd:home}))
    try {
      assert.equal(client.getServerVersion().version,version)
      const icon=client.getServerVersion().icons[0]
      assert.ok(icon.src.startsWith("data:image/svg+xml;base64,"))
      assert.equal((await sharp(Buffer.from(icon.src.split(",")[1],"base64")).metadata()).width,512)
      const tools=(await client.listTools()).tools.map(t=>t.name)
      if(!args.length) {
        assert.deepEqual(tools,['get_status','get_selection'])
        const result=await client.callTool({name:'get_status',arguments:{}})
        assert.equal(JSON.parse(result.content[0].text).status,'LAB_UNAVAILABLE')
        continue
      }
      assert.ok(tools.includes('export_photos'))
      prepare(root)
      mkdirSync(join(root,'test','a'),{mode:0o700})
      writeFileSync(join(root,'test','a','sample.jpg'),jpg)
      writeFileSync(join(root,'test','ReadyPhoto-M0.lrcat'),'marker')
      const [result]=await Promise.all([client.callTool({name:'export_photos',arguments:target}),fixture()])
      assert.equal(JSON.parse(result.content[0].text).status,'EXPORTED')
      assert.deepEqual(readFileSync(join(root,'exports','sample_Final.jpg')),jpg)
    } finally {await client.close()}
  }
  console.log('Packaged stdio and simulated export passed',version)
} finally {rmSync(home,{recursive:true,force:true})}
