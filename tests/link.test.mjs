import sharp from 'sharp'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { mkdirSync, linkSync, symlinkSync, mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import fengari from 'fengari'
import { prepare } from '../dist/bridge.js'
import { applyInput, command, maskInput } from '../dist/edits.js'

const {lua, lauxlib, lualib, to_luastring:bytes, to_jsstring:str} = fengari
const plugin = 'plugin/ReadyPhoto.lrplugin/'
function runtime() {
  const L = lauxlib.luaL_newstate()
  lualib.luaL_openlibs(L)
  function run(code) {
    lua.lua_settop(L,0)
    if (lauxlib.luaL_dostring(L,bytes(code))) throw Error(str(lua.lua_tostring(L,-1)))
    if (lua.lua_isstring(L,-1)) return str(lua.lua_tostring(L,-1))
  }
  lua.lua_pushjsfunction(L,state=>{
    const arg = i=>str(lua.lua_tostring(state,i))
    lua.lua_pushstring(state,bytes(createHmac('sha256',arg(1)).update(arg(2)).digest('hex')))
    return 1
  })
  lua.lua_setglobal(L,bytes('hmac'))
  run(`
    function import(name)
      assert(name == "LrDigest")
      return {HMAC={init=function(algorithm,key)
        assert(algorithm == "SHA256")
        return {update=function(self,data) self.data=data end,
                digest=function(self) return hmac(key,self.data) end}
      end}}
    end
    protocol = (function()
      ${readFileSync(plugin+'Protocol.lua','utf8')}
    end)()
    allowed=true
    function start(raw,clock)
      time=clock
      p=protocol(raw,function() return time end,function() return allowed end)
    end
    function answer(frame)
      return p.answer(frame,function() return "16.0.0" end,function() return selection end)
    end`)
  return run
}

test('Lua parses and rejects wrong catalog, timeout, altered, oversized and repeated requests',()=>{
  const run=runtime()
  for (const file of ['Start.lua','StartEdits.lua','Probe.lua','Session.lua','Info.lua']) run('assert(load([==['+readFileSync(plugin+file,'utf8')+']==]))')
  const key='b'.repeat(64), id='a'.repeat(32), nonce='c'.repeat(32)
  const end=Date.now()+3000
  const raw=id+' '+end+' '+key
  const start='start("'+raw+'",'+(end-1000)+')'
  const proof=createHmac('sha256',key).update('status RP1 '+id+' '+end+' 4000 4001 '+nonce).digest('hex')
  const frame=nonce+' '+proof
  run(`allowed=false; ${start}; assert(not p)
       allowed=true; start("${raw}",${end}); assert(not p)
       ${start}; p.publish(4000,4001)
       assert(not answer("write"))
       assert(not answer(string.rep("x",10000)))
       assert(not answer("${nonce} "..string.rep("0",64)))
       allowed=false; assert(not answer("${frame}"))
       allowed=true; time=${end}; assert(not answer("${frame}"))
       ${start}; p.publish(4000,4001)
       assert(answer("${frame}")); assert(not answer("${frame}"))
       p.publish(5000,5001); assert(not answer("${frame}"))`)
})

test('menu entry reassembles bounded callbacks and rejects extra requests',()=>{
  const run=runtime()
  const key='b'.repeat(64), id='a'.repeat(32), nonce='c'.repeat(32)
  const end=(800000000+978307200)*1000+4000
  const proof=createHmac('sha256',key).update('status RP1 '+id+' '+end+' 4000 4001 '+nonce).digest('hex')
  const cmd='copy '+'e'.repeat(32)+' 11 '+'a'.repeat(64)
  const writeProof=createHmac('sha256',key).update(cmd+' RP1 '+id+' '+end+' 4000 4001 '+nonce).digest('hex')
  const write='!'+nonce+' '+writeProof+' '+cmd.padEnd(176)
  run(`
    local exercise = (function()
      ${readFileSync('tests/entry.lua','utf8')}
    end)()
    local function entry()
      local start=(function()
        ${readFileSync(plugin+'Probe.lua','utf8')}
      end)()
      start(false)
    end
    local request = "${id} ${end} ${key}"
    local frame = "${nonce} ${proof}"
    exercise(entry, request, {}, 1, true)
    exercise(entry, request, {{frame}}, 2)
    for i=1,#frame - 1 do
      exercise(entry, request, {{frame:sub(1,i)}, {frame:sub(i+1) .. "\\n"}}, 2)
    end
    exercise(entry, request, {{frame, "\\n"}}, 2)
    exercise(entry, request, {{frame, frame}}, 1)
    exercise(entry, request, {{frame:sub(1,33)}, {string.rep("x",66)}}, 1)
    exercise(entry, request, {{frame:sub(1,90)}}, 1)
    local write = "${write}"
    for i=1,#write - 1 do
      exercise(entry, request, {{write:sub(1,i)}, {write:sub(i+1)}}, 2, false, "EDIT_DISABLED")
    end
    exercise(entry, request, {{write:sub(1,274)}}, 1)
    exercise(entry, request, {{write.."XX"}}, 1)
  `)
})

async function simulate(root,mode) {
  const file=join(root,'request')
  for(let n=0; n<200 && !existsSync(file); n++) await delay(10)
  const raw=readFileSync(file,'utf8')
  assert.match(raw,/^[0-9a-f]{32} [0-9]{13} [0-9a-f]{64}$/)
  const run=runtime()
  run(`start("${raw}",${Date.now()})`)
  const rx=createServer(), tx=createServer()
  const peers=[]
  for(const server of [rx,tx]) {
    server.on('connection',s=>{ peers.push(s); s.on('error',()=>{}) })
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  try {
    const incoming=once(rx,'connection'), outgoing=once(tx,'connection')
    const ports=run(`return p.publish(${rx.address().port},${tx.address().port})`)
    writeFileSync(join(root,raw.slice(0,32)+'.ports'),ports)
    const [output]=await outgoing
    if (mode==='badHello') {
      const [command]=await Promise.race([incoming,delay(500).then(()=>[])])
      assert.ok(command,'both channels must connect before the greeting')
      const closed=once(command,'close')
      command.resume()
      output.write('0'.repeat(64)+'\n')
      await closed
      assert.equal(command.bytesRead,0)
      return
    }
    output.write(run('return p.hello()'))
    const [input]=await incoming
    let frame=''
    for await (const chunk of input.iterator({destroyOnReturn:false})) {
      frame+=chunk
      if(frame.endsWith('\n')) break
    }
    if (['created','lost','applied','mismatch'].includes(mode)) {
      const applying = mode==='applied'||mode==='mismatch'
      assert.equal(frame.length,276)
      if (applying) assert.match(frame,/^![a-f0-9]{32} [a-f0-9]{64} apply [cf]{32} 42 d{64} -29 -100 x x x 100 +\n$/)
      else assert.match(frame,/^![a-f0-9]{32} [a-f0-9]{64} copy [ae]{32} 11 b{64} +\n$/)
      const status=applying?'APPLIED':'CREATED'
      const settings=applying?(mode==='mismatch'?'0 -100 0 0 0 100':'-0.29 -100 0 0 0 100'):'0.2 0 0 0 0 0'
      const result=status+' 11 SINGLE a 42 11 '+settings+' '+(applying?'c':'d').repeat(64)
      const reply=run('return p.answer('+JSON.stringify(frame)+',nil,nil,function() return "'+result+'" end)')
      assert.ok(reply)
      if (mode!=='lost') output.write(reply)
      await delay(30)
      return
    }
    assert.match(frame,/^[0-9a-f]{32} [0-9a-f]{64}\n$/)
    if (mode==='empty') run('selection="NO_SELECTION"')
    if (mode==='selection') run('selection="SINGLE b 42 11 0.25 -4 3 -2 1 0"')
    if (mode==='invalid') run('selection="SINGLE b 42 11 0.25 -4 3 -2 1 extra"')
    const reply=run('return answer('+JSON.stringify(frame)+')')
    if(mode==='disconnect') return
    if(mode==='oversize') output.write('a'.repeat(513))
    else {
      output.write(mode==='tamper'?'17':reply.slice(0,2))
      await delay(10)
      output.write(reply.slice(2))
    }
    await delay(30)
  } finally {
    for(const s of peers) s.destroy()
    rx.close()
    tx.close()
  }
}

test('official stdio client → TCP pair → real Lua protocol, fault recovery', {timeout:20000+Number(process.env.RP_STRESS||0)*1000},async t=>{
  const home=mkdtempSync(join(tmpdir(),'rp-'))
  const root=join(home,'.readyphoto-m0')
  t.after(()=>rmSync(home,{force:true,recursive:true}))
  prepare(root)
  const client=new Client({name:'test',version:'1'})
  t.after(()=>client.close())
  await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js'],
    env:{HOME:home,USERPROFILE:home}}))
  assert.deepEqual((await client.listTools()).tools.map(x=>x.name),['get_status','get_selection'])
  for(const args of [{path:'../'}, {catalog:'other'}, {revision:'old'}, {lua:'x'}]) {
    const result=await client.callTool({name:'get_status',arguments:args})
    assert.ok(result.isError)
  }
  assert.ok((await client.callTool({name:'get_selection',arguments:{path:'other'}})).isError)
  for (const mode of ['selection','invalid','empty']) {
    const [result]=await Promise.all([client.callTool({name:'get_selection',arguments:{}}),simulate(root,mode)])
    const data=JSON.parse(result.content[0].text)
    if (mode==='invalid') assert.equal(data.status,'REJECTED')
    else if (mode==='empty') assert.deepEqual(data,{status:'NO_SELECTION'})
    else assert.deepEqual(data,{status:'SINGLE',catalog:'M0_TEST',source:'b',photoId:'42',masterId:'11',
      virtualCopy:true,develop:{exposure:0.25,contrast:-4,highlights:3,shadows:-2,whites:1,blacks:0}})
  }
  const modes=['badHello','disconnect','tamper','oversize','success','success']
  for(const mode of modes.concat(Array(Number(process.env.RP_STRESS||0)).fill('success'))) {
    const [result]=await Promise.all([client.callTool({name:'get_status',arguments:{}}),simulate(root,mode)])
    const status=JSON.parse(result.content[0].text)
    assert.equal(status.status,mode==='success'?'CONNECTED':'REJECTED')
    if(mode==='success') assert.equal(status.host,'16.0.0')
    assert.deepEqual(readdirSync(root),['test'])
  }
})

test('selection checks active photo first, limits sources, and rechecks after Develop',()=>{
  const run=runtime()
  run(`
    local read = (function()
      ${readFileSync(plugin+'Selection.lua','utf8')}
    end)()
    local function photo(id, path, master)
      local raw={path=path, isVirtualCopy=master~=nil, masterPhoto=master}
      return {localIdentifier=id,getRawMetadata=function(_,key) return raw[key] end}
    end
    local a=photo(11,'/lab/a/sample.jpg')
    local b=photo(12,'/lab/b/sample.jpg')
    local v=photo(13,'/lab/a/sample.jpg',a)
    local active, list=nil,{a,b}
    local catalog={getTargetPhoto=function() return active end,
      getTargetPhotos=function() assert(active); return list end}
    local function inspect() return read(catalog,{['/lab/a/sample.jpg']='a',['/lab/b/sample.jpg']='b'}) end
    assert(inspect()=='NO_SELECTION')
    active=a
    assert(inspect()=='MULTIPLE 2')
    active=photo(14,'/outside/sample.jpg'); list={active}
    assert(inspect()=='OUTSIDE_LAB')
    active=v; list={v}
    local settings={Exposure2012=0.25, Contrast2012=-3, Highlights2012=0, Shadows2012=2, Whites2012=4, Blacks2012=-1}
    v.getDevelopSettings=function() return settings end
    assert(inspect()=='SINGLE a 13 11 0.25 -3 0 2 4 -1')
    settings.Blacks2012=nil
    assert(inspect()=='UNAVAILABLE')
    settings.Blacks2012=0
    v.getDevelopSettings=function() active=b;list={b};return settings end
    assert(inspect()=='SELECTION_CHANGED')
  `)
})

test('lab editor restricts ownership, rechecks selection inside the gate and verifies inherited settings',()=>{
  const run=runtime()
  run(`
    local digest=import "LrDigest"
    digest.SHA256={digest=function(data) return hmac("test",data) end}
    import=function(name) assert(name=="LrDigest");return digest end
    local selection=(function()
      ${readFileSync(plugin+'Selection.lua','utf8')}
    end)()
    local masks=(function()
      ${readFileSync(plugin+'Masks.lua','utf8')}
    end)()
    local creative=(function()
      ${readFileSync(plugin+'Creative.lua','utf8')}
    end)()
    require=function(name) if name=="Creative" then return creative end;if name=="Masks" then return masks end;assert(name=="Selection"); return selection end
    local newEditor=(function()
      ${readFileSync(plugin+'Edits.lua','utf8')}
    end)()
    ${readFileSync('tests/edits.lua','utf8')}
  `)
})

test('signed lab writes bind all arguments, require opt-in and cannot replay',()=>{
  const run=runtime()
  const end=Date.now()+4000, key='b'.repeat(64), id='a'.repeat(32), nonce='c'.repeat(32)
  const cmd='apply '+'f'.repeat(32)+' 2 '+'e'.repeat(64)+' 50 x x x x x'
  const mac=createHmac('sha256',key).update(cmd+' RP1 '+id+' '+end+' 4000 4001 '+nonce).digest('hex')
  const frame='!'+nonce+' '+mac+' '+cmd.padEnd(176)
  run(`
    local function reset()
      start("${id} ${end} ${key}",${end}-1000)
      p.publish(4000,4001)
    end
    local count=0
    local function apply(cmd)
      assert(cmd=="${cmd}")
      count=count+1
      return "VERIFY_FAILED"
    end
    local frame="${frame}"
    reset()
    assert(p.answer(frame,nil,nil,nil):match("^EDIT_DISABLED "))
    reset()
    assert(not p.answer(frame:sub(1,-2),nil,nil,apply))
    assert(not p.answer(frame:gsub("50 x","51 x"),nil,nil,apply))
    assert(count==0)
    assert(p.answer(frame.."\\n",nil,nil,apply):match("^VERIFY_FAILED "))
    assert(not p.answer(frame,nil,nil,apply))
    assert(count==1)
    reset()
    time=${end}
    assert(not p.answer(frame,nil,nil,apply) and count==1)
  `)
})

test('MCP write opt-in uses a strict schema, refuses unsafe files, and journals before dispatch', async t=>{
  const home=mkdtempSync(join(tmpdir(),'rp-edit-'))
  const root=join(home,'.readyphoto-m0')
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  prepare(root)
  const client=new Client({name:'test',version:'1'})
  t.after(()=>client.close())
  await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js','--lab-write'],
    env:{HOME:home,USERPROFILE:home}}))
  const tools=(await client.listTools()).tools
  assert.deepEqual(tools.map(x=>x.name),['get_status','get_selection','create_virtual_copy','apply_develop_settings'])
  assert.ok(tools.slice(2).every(tool=>tool.annotations.readOnlyHint===false))
  const base={operation_id:'a'.repeat(32),photo_id:'11',expected_revision:'b'.repeat(64)}
  const create=args=>client.callTool({name:'create_virtual_copy',arguments:args})
  const apply=settings=>client.callTool({name:'apply_develop_settings',arguments:{...base,settings}})
  for (const settings of [{},{exposure:1e-20},{exposure:0.1+0.2},{exposure:0.123},{exposure:5.01},{exposure:1,blacks:-101},{contrast:0.1},
    {shadows:100.1},{exposure:'1'},{whites:null},{mask:1},{highlights:1,extra:true}]) {
    assert.ok((await apply(settings)).isError,JSON.stringify(settings))
  }
  for(const extra of [{photo_id:'0'},{operation_id:'../'},{expected_revision:'x'},{path:'any'}])
    assert.ok((await create({...base,...extra})).isError)
  const data=result=>JSON.parse(result.content[0].text)
  assert.equal(data(await create(base)).status,'LAB_UNAVAILABLE')
  const folder=join(root,'test','a'), file=join(folder,'sample.jpg')
  mkdirSync(folder)
  const catalog=join(root,'test','ReadyPhoto-M0.lrcat')
  writeFileSync(catalog,'test')
  linkSync(catalog,file)
  assert.equal(data(await create(base)).status,'LAB_UNAVAILABLE')
  rmSync(file)
  if(process.platform!=='win32'){
    symlinkSync(catalog,file)
    assert.equal(data(await create(base)).status,'LAB_UNAVAILABLE')
    rmSync(file)
  }
  writeFileSync(file,await sharp({create:{width:8,height:8,channels:3,background:'red'}}).jpeg().toBuffer())
  const [created]=await Promise.all([create(base),simulate(root,'created')])
  assert.equal(data(created).status,'CREATED')
  assert.equal(data(created).sourcePhotoId,'11')
  assert.equal(data(created).photoId,'42')
  assert.equal(data(created).revision,'d'.repeat(64))
  assert.deepEqual(data(await create(base)),{...data(created),replayed:true})
  assert.equal(data(await apply({contrast:1})).status,'OPERATION_CONFLICT')
  for (const mode of ['applied','mismatch']) {
    const args={operation_id:(mode==='applied'?'c':'f').repeat(32),photo_id:'42',expected_revision:'d'.repeat(64),
      settings:{blacks:100,exposure:-0.29,contrast:-100}}
    const edit=()=>client.callTool({name:'apply_develop_settings',arguments:args})
    const [reply]=await Promise.all([edit(),simulate(root,mode)])
    const status=mode==='applied'?'APPLIED':'UNKNOWN'
    assert.equal(data(reply).status,status)
    assert.equal(data(await edit()).status,status)
    if (mode==='applied') assert.equal(data(reply).develop.exposure,-0.29)
  }
  const lost={...base,operation_id:'e'.repeat(32)}
  const [unknown]=await Promise.all([create(lost),simulate(root,'lost')])
  assert.equal(data(unknown).status,'UNKNOWN')
  assert.equal(data(await create(lost)).status,'UNKNOWN')
  assert(!existsSync(join(root,'request')))
})

test('all 1,001 allowed exposure steps survive strict validation and wire encoding',()=>{
  const base={operation_id:'a'.repeat(32),photo_id:'1',expected_revision:'b'.repeat(64)}
  for (let n=-500;n<=500;n++) {
    const input=applyInput.parse({...base,settings:{exposure:n/100}})
    assert.equal(command(input).split(' ')[4],String(n))
  }
})

test('edit session stops on leaving Library even if the catalog and selection are unchanged',()=>{
  const run=runtime()
  run(`
    local module, polls = "library", 0
    local host={
      LrApplication={activeCatalog=function()
        return {getPath=function() return "/lab/.readyphoto-m0/test/ReadyPhoto-M0.lrcat" end}
      end},
      LrPathUtils={
        child=function(a,b) return a.."/"..b end,
        getStandardFilePath=function() return "/lab" end
      },
      LrDate={currentTime=function() return 800000000 end},
      LrApplicationView={getCurrentModuleName=function() return module end},
      LrTasks={
        startAsyncTask=function(fn) fn() end,
        pcall=function(fn) fn() end,
        sleep=function()
          polls=polls+1
          assert(polls==1,"edit session survived module switch")
          module="develop"
        end
      }
    }
    import=function(name) return host[name] end
    require=function(name) assert(name=="Protocol");return protocol end
    io.open=function() return nil end
    local start=(function()
      ${readFileSync(plugin+'Probe.lua','utf8')}
    end)()
    start(true)
    assert(polls==1 and not _G.readyPhotoLabRunning)
    start(true)
    assert(polls==1 and not _G.readyPhotoLabRunning)
  `)
})

test('preview deadline cannot authorize an edit or a replay',()=>{
  const run=runtime()
  const end=Date.now()+30000, key='b'.repeat(64), id='a'.repeat(32), nonce='c'.repeat(32)
  const frame=cmd=>{
    const mac=createHmac('sha256',key).update(cmd+' RP1 '+id+' '+end+' 4000 4001 '+nonce).digest('hex')
    return '!'+nonce+' '+mac+' '+cmd.padEnd(176)
  }
  run(`
    local raw="${id} ${end} ${key}"
    start(raw,${end}-30000)
    assert(not p)
    start(raw.." P",${end}-30000)
    p.publish(4000,4001)
    local render="${frame('preview 2 '+'e'.repeat(64))}"
    local copy="${frame('copy '+'d'.repeat(32)+' 2 '+'e'.repeat(64))}"
    local delivery="${frame('export '+'d'.repeat(32)+' 2 '+'e'.repeat(64))}"
    assert(not p.answer(delivery,nil,nil,error))
    assert(not p.answer(copy,nil,nil,error))
    assert(p.answer(render,nil,nil,function() return "STALE_REVISION" end):match("^STALE_REVISION "))
    assert(not p.answer(render,nil,nil,error))
    start(raw.." E",${end}-30000)
    p.publish(4000,4001)
    assert(not p.answer(render,nil,nil,error))
    assert(not p.answer(copy,nil,nil,error))
    assert(p.answer(delivery,nil,nil,function() return "EXPORT_DISABLED" end):match("^EXPORT_DISABLED "))
    assert(not p.answer(delivery,nil,nil,error))
  `)
})

test('render discards a revision changed while Lightroom yielded',()=>{
  runtime()(`
    local host={
      LrExportSession=function(req)
        assert(#req.photosToExport==1 and req.exportSettings.LR_export_colorSpace=="sRGB")
        return {renditions=function() return ipairs({{waitForRender=function() return true,"stage/a.jpg" end}}) end}
      end,
      LrDigest={SHA256={digest=function() return "abc" end}},
      LrFileUtils={exists=function() return "directory" end},
      LrPathUtils={parent=function() return "stage" end}
    }
    import=function(name) return host[name] end
    io.open=function() return {read=function() return "data" end,close=function() end} end
    local render=(function()
      ${readFileSync(plugin+'Preview.lua','utf8')}
    end)()
    local n=0
    local editor={eligible=function() return true end,selection=function()
      n=n+1
      return "",{id="1",revision=n==1 and "abc" or "def",photo={}}
    end}
    assert(render(editor,"preview 1 abc","stage",function() return true end)=="STALE_REVISION")
    assert(n==2)
  `)
})

test('preview, write and export tool permissions are independent',async()=>{
  for (const arg of ['--lab-preview','--lab-write','--lab-export','--unknown']) {
    const client=new Client({name:'permission-check',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js',arg]}))
    try {
      const names=(await client.listTools()).tools.map(t=>t.name)
      assert.equal(names.includes('export_photos'),arg==='--lab-export')
      assert.equal(names.includes('render_preview'),arg==='--lab-preview')
      for (const name of ['create_virtual_copy','apply_develop_settings']) assert.equal(names.includes(name),arg==='--lab-write')
    } finally {await client.close()}
  }
})

test('mask commands fit the signed frame and reject custom payloads or invalid levels',()=>{
  const base={operation_id:'a'.repeat(32),photo_id:'9'.repeat(19),expected_revision:'b'.repeat(64)}
  for (const mask of ['radial','linear','combined','c'.repeat(32)]) {
    for (const localExposure of [-0.25,0.25]) {
      const cmd=command(maskInput.parse({...base,mask,localExposure}))
      assert.ok(cmd.length<=176)
      assert.ok(cmd.endsWith(' '+mask+' '+localExposure*100))
    }
  }
  for (const override of [{mask:'subject'},{mask:'a'.repeat(31)},{localExposure:0},{localExposure:0.251},{settings:{}}])
    assert.equal(maskInput.safeParse({...base,mask:'linear',localExposure:0.25,...override}).success,false)
})

test('mask opt-in exposes only copy, selection, preview, status and lab masks',async()=>{
  for (const arg of ['--lab-write-preview','--lab-masks']) {
    const client=new Client({name:'mask-scope',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js',arg]}))
    try {
      const names=(await client.listTools()).tools.map(tool=>tool.name)
      assert.deepEqual(names.sort(),['get_status','get_selection','render_preview','create_virtual_copy',
        arg==='--lab-masks'?'apply_lab_mask':'apply_develop_settings'].sort())
    } finally {await client.close()}
  }
})

test('AI lab refuses unsupported types, paths and ambiguous updates',async()=>{
  const {aiInput}=await import('../dist/edits.js')
  const target={operation_id:'a'.repeat(32),photo_id:'9'.repeat(19),expected_revision:'b'.repeat(64)}
  for (const ai of ['subject','sky','background','d'.repeat(32)]) {
    const args=aiInput.parse({...target,ai})
    assert.ok(command(args).startsWith('ai ') && command(args).length<=176)
  }
  for (const ai of ['people','objects','landscape','subject extra','c'.repeat(31)])
    assert.equal(aiInput.safeParse({...target,ai}).success,false)
  assert.equal(aiInput.safeParse({...target,ai:'subject',path:'x'}).success,false)
  for (const mode of ['--lab-ai','--lab-masks','--lab-write-preview']) {
    const client=new Client({name:'ai-scope',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js',mode]}))
    try {
      const names=(await client.listTools()).tools.map(t=>t.name)
      assert.equal(names.includes('apply_lab_ai_mask'),mode==='--lab-ai')
      if (mode==='--lab-ai') assert.deepEqual(names.sort(),['apply_lab_ai_mask','create_virtual_copy','get_selection','get_status','render_preview'])
    } finally {await client.close()}
  }
})

test('AI controller waits for segmentation and checks tool identity, selection and readiness',()=>{
  runtime()(`
    local module,permit,busy,started,polls,writes,creates,need
    local id=string.rep("a",32)
    local tool={ID="image",Type="aiSelection",Subtype="object",MaskSubCategoryID=22}
    local g={CorrectionActive=true,CorrectionID="generated",CorrectionSyncID=id,LocalExposure2012=0,
      CorrectionMasks={{What="Mask/Image",MaskActive=true,MaskID="image",MaskDigest="opaque",
        MaskSubType=0,MaskSubCategoryID=22}}}
    local groups={{CorrectionID="a"},{CorrectionID="b"},{CorrectionID="c"}}
    local function list()
      local items={{ID="a"},{ID="b"},{ID="c"}}
      if started then
        polls=polls+1
        if polls<=2 then return end
      end
      if groups[4] then items[4]={ID="generated",Tools={tool}} end
      return items
    end
    local host={
      LrDevelopController={
        goToMasking=function() end,
        getAllMasks=list,
        getSelectedMask=function() if polls>2 then return "generated" end end,
        createNewMask=function(kind,key)
          assert(kind=="aiSelection" and key=="background")
          creates=creates+1
          started=true
          groups[4]=g
        end,
        selectMask=function(key) assert(key=="generated");started=true end,
        setValue=function(k,v) assert(k=="local_Exposure" and v==-1);writes=writes+1 end,
        getValue=function() return -1 end
      },
      LrApplicationView={
        getCurrentModuleName=function() return module end,
        switchToModule=function(m) assert(busy);module=m end
      },
      LrTasks={sleep=function() end,pcall=pcall}
    }
    import=function(name) return host[name] end
    require=function(name)
      assert(name=="Masks")
      return {describe=function() return "MASKS",{radial=1,linear=2,combined=3} end}
    end
    local ai=(function()
      ${readFileSync(plugin+'AI.lua','utf8')}
    end)()
    local function request(key,existing)
      module,busy,started,polls="library",false,false,0
      groups[4]=existing and g or nil
      local snapshot={groups[1],groups[2],groups[3],groups[4]}
      local photo={getDevelopSettings=function() return {MaskGroupBasedCorrections=groups} end,
        needsUpdateAISettings=function() return need end}
      local s={photo=photo,settings={MaskGroupBasedCorrections=snapshot},fingerprint="version"}
      local status=ai.perform(s," "..key,function() return permit end,
        function(on) busy=on end,function() return "version" end)
      assert(not busy)
      return status
    end
    writes,creates,permit,need=0,0,true,false
    assert(request("background")==nil and creates==1 and polls==3 and module=="library")
    assert(request("subject",true)=="INVALID_SETTINGS")
    tool.MaskSubCategoryID=23
    assert(request(id,true)=="VERIFY_FAILED" and writes==0)
    tool.MaskSubCategoryID=22
    tool.ID="other"
    assert(request(id,true)=="STALE_REVISION" and writes==0)
    tool.ID="image"
    permit=false
    assert(request(id,true)=="TARGET_CHANGED" and writes==0)
    permit,need=true,true
    assert(request("background")=="VERIFY_FAILED")
    need=false
    assert(request(id,true)==nil and writes==1 and module=="library")
    host.LrDevelopController.createNewMask=function() error("SDK") end
    assert(request("background")=="UNKNOWN" and module=="library")
  `)
})

test('Lightroom grant renewal preserves scope, isolates records and never restores a revoked grant',()=>{
  runtime()(`
    local files={["/a.jpg"]="fixture"}
    local photo={checkPhotoAvailability=function() return true end,
      getRawMetadata=function(_,key) return ({path="/a.jpg",uuid="a1",fileFormat="JPG"})[key] end}
    local catalog={getTargetPhoto=function() return photo end,getTargetPhotos=function() return {photo} end,
      getPath=function() return "/test.lrcat" end}
    local sdk={LrApplication={activeCatalog=function() return catalog end},
      LrDigest={SHA256={digest=function(s) return hmac("test",s) end}},
      LrPathUtils={child=function(a,b) return a.."/"..b end},
      LrFileUtils={exists=function(p) return p=="/root" and "directory" or files[p] end,
        delete=function(p) files[p]=nil end}}
    import=function(name) return assert(sdk[name]) end
    local io={open=function(p,mode)
      if mode=="rb" and not files[p] then return nil end
      return {read=function(_,n) return files[p]:sub(1,n) end,write=function(_,s) files[p]=s end,close=function() end}
    end}
    local open=(function()
      ${readFileSync(plugin+'Session.lua','utf8')}
    end)()
    local g=assert(open("/root","edit",1800000000000,"16.0.0","test"))
    local original=files["/root/session"]
    assert(g.scope==hmac("test",original) and g.selected=="a1")
    assert(g.renew(1800001000000) and g.renew(1800002000000))
    assert(files["/root/session"]==original.."\\n1800002000000" and g.valid())
    assert(g.save("a1","marker") and g.load("a1")=="marker" and not g.load("a2"))
    local nextGrant=open("/root","edit",1800003000000,"16.0.0","test")
    assert(not g.renew(1800004000000) and not g.save("a1","overwritten"))
    g.close()
    assert(nextGrant.valid() and nextGrant.load("a1")=="marker")
    nextGrant.close()
    assert(not nextGrant.valid() and not nextGrant.renew(1800005000000))
  `)
})

test('project confirmation binds the exact master, rechecks imports and fails closed on races',()=>{
  runtime()(`
    local files,active,source,decision,hook,existing
    local clock,adds=10000,0
    local path="/photos/雪.JPG"
    local name="/root/project-request"
    local hash=function(data) return hmac("test",data) end
    local photo={localIdentifier=7,checkPhotoAvailability=function() return true end,
      getRawMetadata=function(_,k) return ({path=path,uuid="master",fileFormat="JPG",isVirtualCopy=false})[k] end}
    local other={localIdentifier=8,getRawMetadata=function(_,k)
      return ({path="/another/雪.JPG",uuid="other",fileFormat="JPG",isVirtualCopy=false})[k] end}
    local catalog={kAllPhotos="all",getPath=function() return source end,
      getTargetPhoto=function() return active end,getTargetPhotos=function() return {active} end,
      findPhotoByPath=function(_,p) assert(p==path);return existing end,
      withWriteAccessDo=function(_,title,fn) if hook then hook() end;fn();return "executed" end,
      addPhoto=function(_,p) assert(p==path and not existing);adds=adds+1;existing=photo end,
      setActiveSources=function(_,s) assert(s=="all") end,
      setSelectedPhotos=function(_,p,others) assert(#others==0); active=p end}
    local sdk={LrApplication={activeCatalog=function() return catalog end},
      LrPathUtils={child=function(a,b) return a.."/"..b end},LrTasks={sleep=function() end},
      LrDialogs={confirm=function(_,text) assert(text:find(path,1,true));return decision end},
      LrDigest={SHA256={digest=hash}},LrFileUtils={exists=function(p)
        return p=="/root" and "directory" or files[p] end,delete=function(p) files[p]=nil end}}
    import=function(k) return assert(sdk[k]) end
    local io={open=function(p,mode)
      if mode=="rb" and not files[p] then return nil end
      return {read=function(_,n) return files[p]:sub(1,n) end,write=function(_,s) files[p]=s end,close=function() end}
    end}
    local confirm=(function()
      ${readFileSync(plugin+'Project.lua','utf8')}
    end)()
    local open=(function()
      ${readFileSync(plugin+'Session.lua','utf8')}
    end)()
    local function attempt(choice,found,change)
      files={[name]=table.concat({"build","60000",path,hash("fixture")},"\\n"),[path]="fixture"}
      decision,existing,hook,active,source=choice,found,change,other,"/test.lrcat"
      return confirm("/root","build",function() return clock end,function() return true end)
    end
    assert(not attempt("cancel") and not files[name] and adds==0)
    assert(not attempt("ok",other) and active==other and adds==0)
    assert(not attempt("ok",nil,function() source="/changed.lrcat" end) and adds==0)
    assert(not attempt("ok",nil,function() files[path]="changed" end) and adds==0)
    assert(not attempt("ok",nil,function() files[name]="replaced" end) and adds==0)
    clock=60001
    assert(not attempt("ok") and adds==0)
    clock=10000
    assert(attempt("ok",nil,function() existing=photo end) and adds==0)
    local p=assert(attempt("ok"))
    assert(adds==1 and active==photo and not files[name])
    assert(attempt("ok",photo) and adds==1)
    files[path]="changed"
    assert(not open("/root","project",1800000000000,"16.0.0","build",p))
    files[path]="fixture"
    local grant=assert(open("/root","project",1800000000000,"16.0.0","build",p))
    assert(grant.selected=="master" and grant.valid())
    local second="/photos/next.jpg"
    local function batch()
      files[second]="next"
      files[name]=table.concat({"build","60000",path,hash("fixture"),second,hash("next")},"\\n")
      return assert(confirm("/root","build",function() return clock end,function() return true end))
    end
    local first=batch()
    assert(first.index==1 and first.total==2)
    files[second]="replaced"
    assert(not first.advance(function() return true end) and active==photo and adds==1)
    assert(not batch().advance(function() return false end) and adds==1)
    first=batch()
    source="/other.lrcat"
    assert(not first.advance(function() return true end) and adds==1)
  `)
})

test('editable gradients require bounded geometry and fit the authenticated frame',async()=>{
  const {gradientInput}=await import('../dist/edits.js')
  const base={photo_id:'9'.repeat(19),operation_id:'a'.repeat(32),expected_revision:'c'.repeat(64),localExposure:-1.25}
  for(const [gradient,points] of [['linear',[100,100,100,0]],['radial',[5,10,100,90]],['combined',[5,10,100,90,100,100,100,0]]]) {
    const cmd=command(gradientInput.parse({...base,gradient,points}))
    assert.ok(cmd.startsWith('gradient ') && cmd.length<=176)
  }
  for(const points of [[5,5,5,5],[90,10,50,80],[0,0,101,50],[0,0,1.5,10],[]])
    assert.equal(gradientInput.safeParse({...base,gradient:'radial',points}).success,false)
  assert.equal(gradientInput.safeParse({...base,gradient:'linear',points:[1,1,1,1]}).success,false)
})

test('only a matched project grant accepts the full server deadline without an artificial wait',()=>{
  const run=runtime()
  run(`
    local function accepts(ms,flag,trusted)
      local raw=string.rep("a",32).." "..string.format("%.0f",1700000000000+ms).." "..string.rep("b",64)..flag
      return protocol(raw,function() return 1700000000000 end,function() return true end,trusted)
    end
    assert(accepts(20000,"",true) and not accepts(20001,"",true))
    assert(not accepts(20000,"",false) and not accepts(0,"",true))
    for _,flag in ipairs({" P"," E"," A"}) do
      assert(accepts(45000,flag,true) and not accepts(45001,flag,true))
      assert(not accepts(45000,flag,false))
    end`)
})

test('native corrections reject drift, extra side effects and incompatible sources',()=>{
  const run=runtime()
  run(`
    local module,valid,writes="library",true,0
    local current={HDREditMode=0,Exposure2012=0,Texture=4}
    local C={setAutoTone=function() writes=writes+1;current.Exposure2012=1;current.Texture=7 end}
    local V={getCurrentModuleName=function() return module end,switchToModule=function(m) module=m end}
    local T={sleep=function() end,pcall=pcall}
    function import(k) return ({LrApplicationView=V,LrDevelopController=C,LrTasks=T})[k] end
    local native=(function()
      ${readFileSync(plugin+'Native.lua','utf8')}
    end)()
    local function digest(d) return tostring(d.Exposure2012)..":"..tostring(d.Texture) end
    local photo={getDevelopSettings=function() return current end,needsUpdateAISettings=function() return false end,
      getRawMetadata=function() return "JPG" end}
    local function apply(tail)
      local s={settings={HDREditMode=0,Exposure2012=0,Texture=4},photo=photo,fingerprint="0:4"}
      return native(s," control "..tail,function() return valid end,function() end,digest)
    end
    assert(apply("denoise 50")=="UNAVAILABLE")
    assert(apply("blur 35 invalid")=="INVALID_SETTINGS")
    assert(apply("denoise 0")=="INVALID_SETTINGS")
    assert(apply("anything")=="INVALID_SETTINGS")
    current.Texture=5
    assert(apply("auto")=="STALE_REVISION" and writes==0 and module=="library")
    current.Texture=4
    assert(apply("auto")=="VERIFY_FAILED" and writes==1 and module=="library")
  `)
})
