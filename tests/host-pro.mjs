// Manual only. Requires the staged, isolated Proof catalog and project.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {writeFileSync,readFileSync,realpathSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {homedir} from 'node:os'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {lab,version} from '../dist/bridge.js'
import {session,digest,workspace} from '../dist/session.js'
import {trust} from '../dist/trust.js'
import sharp from 'sharp'

const root=join(lab,'pro.05'),catalog=join(root,'catalog','Proof.lrcat'),project=join(root,'project')
assert.equal(realpathSync(catalog),catalog)
assert.equal(realpathSync(process.env.READYPHOTO_PROJECT),project)
assert.ok(trust(workspace,project,catalog))
assert.equal(execFileSync('/usr/bin/defaults',['read','com.adobe.LightroomClassicCC7','libraryToLoad20'],{encoding:'utf8'}).trim(),catalog)
assert.equal(readFileSync(join(homedir(),'Library/Application Support/Adobe/Lightroom/Preferences','Lightroom Classic CC 7 Startup Preferences.agprefs'),'utf8').split(catalog).length,3)
const client=new Client({name:'studio-test',version})
const pin=p=>({photo_id:p.photoId,expected_revision:p.revision})
const op=p=>({...pin(p),operation_id:randomBytes(16).toString('hex')})
async function call(name,args={},status='SINGLE'){
  const start=Date.now()
  const r=await client.callTool({name,arguments:args})
  assert.ok(!r.isError,r.content[0].text)
  const data=JSON.parse(r.content[0].text)
  console.log(Date.now()-start,name,args.adjustment?.type??'',data.status,data.photoId??'',data.maskCount??'',data.relativePath??'')
  assert.equal(data.status,status)
  return data
}
const read=()=>call('get_selected_photos')
const adjust=(p,adjustment)=>call('apply_creative',{...op(p),adjustment},'APPLIED')
const copy=p=>call('create_virtual_copy',op(p),'CREATED')
const render=p=>call('render_preview',pin(p),'RENDERED')
const action=process.argv[2]
try {
  const transport=new StdioClientTransport({command:process.env.READYPHOTO_BINARY,args:['--session-images'],env:{READYPHOTO_PROJECT:project}})
  await client.connect(transport)
  assert.equal(client.getServerVersion().version,version)
  const page=await call('list_project_photos',{},'LISTED')
  assert.ok(page.files.find(f=>f.name==='hdr.jpg')?.gainMap)
  const panels={
    glow:['portrait.jpg',{Glow:18,GlowRange:45,GlowSpread:40,GlowWarmth:10,GlowDirection:30,GlowDirectionalSoftness:60,GlowStyle:1}],
    color:['portrait.jpg',{IncrementalTemperature:8,IncrementalTint:4,Texture:-8,Clarity2012:3,Dehaze:2,
      ColorGradeMidtoneHue:32,ColorGradeMidtoneSat:8,ColorGradeBlending:55,RedHue:3}],
    optical:['canon.cr2',{Temperature:5200,Tint:10,AutoLateralCA:1,Sharpness:45,SharpenRadius:1.2,
      LuminanceSmoothing:12,ColorNoiseReduction:27,PostCropVignetteAmount:-8,GrainAmount:8}],
    framing:['light.jpg',{CropLeft:0.1,CropTop:0.1,CropRight:0.9,CropBottom:0.9}],
    transform:['ski.jpg',{PerspectiveRotate:1.2,PerspectiveVertical:3,PerspectiveScale:108,LensManualDistortionAmount:2}]
  }
  async function openCopy(file){
    await call('open_project_photo',{path:join(project,file)},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    const p=await read()
    assert.equal(p.fileName,file)
    assert.equal(p.virtualCopy,false)
    return copy(p)
  }
  const bokeh=action==='blur'?'circle':/^blur-(blade|soapbubble|ring|anamorphic)$/.exec(action)?.[1]
  if(action==='visual'||action==='adaptive'){
    // Manual visual decisions live only in the isolated fixture directory.
    const dir=realpathSync(process.env.READYPHOTO_REVIEW)
    assert.equal(join(root,dir.split('/').at(-2),dir.split('/').at(-1)),dir)
    const paths=(action==='adaptive'?['ski.jpg']:['ski.jpg','portrait.jpg']).map(f=>join(project,f))
    const {job}=await call('project_queue',{task:{action:'start',paths,allow_module_switch:true}},'JOB_STARTED')
    let verified=false
    for(let i=0;i<2400;i++){
      await delay(400)
      const result=await client.callTool({name:'refine_photo',arguments:{job}})
      const frame=JSON.parse(result.content[0].text)
      if(frame.status==='NO_FRAME'){
        const r=await client.callTool({name:'project_queue',arguments:{task:{action:'status',job}}})
        const report=JSON.parse(r.content[0].text)
        if(report.state==='running') continue
        console.log(report.state,report.items.map(row=>[row.n,row.state,row.error,row.checks]))
        assert.equal(report.state,'complete')
        assert.equal(report.counts.done,paths.length)
        for(const row of report.items){
          const out=await call('get_operation',{operation_id:row.op},'EXPORTED')
          const bytes=readFileSync(join(project,row.output))
          assert.equal(digest(bytes),out.sha256)
          const m=await sharp(bytes).metadata()
          assert.deepEqual([m.width,m.height],[out.width,out.height])
        }
        verified=true
        console.log('visual verified',action,paths.length)
        break
      }
      assert.equal(frame.status,'VISUAL_REVIEW')
      assert.equal(session().catalog,catalog)
      assert.equal(frame.name,paths[frame.index-1].split('/').pop())
      const prefix=join(dir,frame.index+'-'+frame.stage+(frame.stage==='corrected'?'-'+frame.round:''))
      console.log('adaptive',frame.round,frame.masks.map(m=>[m.index,m.kind,m.exposure]))
      const image=Buffer.from(result.content[1].data,'base64')
      writeFileSync(prefix+'.png',image,{flag:'wx'})
      await sharp(image).resize(640,640,{fit:'inside'}).png().toFile(prefix+'-small.png')
      console.log(frame.index,frame.stage,frame.quality.p05,frame.quality.p50,frame.quality.p95,frame.checks,frame.mask,frame.styles?.length,frame.develop)
      for(let n=0;n<1080&&!existsSync(prefix+'.json');n++) await delay(500)
      const reply={...JSON.parse(readFileSync(prefix+'.json','utf8')),ticket:frame.ticket}
      if(action==='adaptive'&&reply.action==='accept'){
        assert.ok(frame.round>=3)
        assert.ok(frame.masks.filter(m=>m.kind==='ai').length>=2)
        assert.ok(frame.masks.filter(m=>m.kind!=='ai').length>=2)
        assert.equal(new Set(frame.masks.map(m=>m.index)).size,frame.masks.length)
      }
      await call('refine_photo',{job,reply},'DECISION_ACCEPTED')
      await call('refine_photo',{job,reply},'STALE_FRAME')
    }
    assert.ok(verified)
  } else if(action==='queue-continuous'){
    const paths=Array.from({length:17},(_,i)=>join(project,'queue-continuous-'+i+'.jpg'))
    const {job}=await call('project_queue',{task:{action:'start',paths,professional:false}},'JOB_STARTED')
    let report
    for(let i=0;i<600;i++){
      await delay(1000)
      report=await call('project_queue',{task:{action:'status',job}},'JOB_STATUS')
      console.log(report.state,report.counts)
      if(report.state!=='running') break
    }
    assert.equal(report.state,'complete')
    assert.equal(report.counts.done,17)
    assert.equal(session().catalog,catalog)
    for(const [i,item] of report.items.entries()){
      assert.equal(join(project,item.name),paths[i])
      const receipt=await call('get_operation',{operation_id:item.op},'EXPORTED')
      assert.equal(digest(readFileSync(join(project,item.output))),receipt.sha256)
    }
    console.log('continuous queue verified 17 deliveries')
  } else if(action==='queue'||action==='queue-resume'){
    const paths='dark.jpg light.jpg ski.jpg hdr.jpg portrait.jpg phone.heic cold.heic range.heic test700.nef test1042.dng test647.arw eos.cr3 canon.cr2 lumix.rw2 olympus.orf fuji.raf queue-extra.jpg queue-last.jpg queue-bad.jpg'.split(' ').map(name=>join(project,name))
    const jobFile=join(root,'queue-test.json')
    const task=async task=>call('project_queue',{task},task.action==='status'?'JOB_STATUS':'JOB_STARTED')
    const start=action==='queue'
    const {job}=start?await task({action:'start',paths,professional:false}):JSON.parse(readFileSync(jobFile,'utf8'))
    assert.match(job,/^[0-9a-f]{32}$/)
    if(start) writeFileSync(jobFile,JSON.stringify({job}),{flush:true})
    else {
      const interrupted=await task({action:'status',job})
      assert.equal(interrupted.state,'interrupted')
      assert.equal(interrupted.counts.done,16)
      await task({action:'resume',job})
    }
    let last=''
    async function poll(){
      for(let n=0;n<2400;n++){
        await delay(250)
        const r=await client.callTool({name:'project_queue',arguments:{task:{action:'status',job}}})
        const report=JSON.parse(r.content[0].text)
        assert.equal(report.status,'JOB_STATUS')
        const stamp=JSON.stringify([report.state,report.counts])
        if(last!==stamp){
          console.log(stamp,report.items.filter(i=>i.error).map(i=>[i.n,i.error]))
          last=stamp
        }
        if(report.state!=='running'||(start&&report.counts.done===16)) return report
      }
      throw Error('queue timeout')
    }
    const report=await poll()
    if(start){
      assert.equal(report.counts.done,16)
      assert.equal(session().catalog,catalog)
      assert.ok(transport.pid>1)
      process.kill(transport.pid,'SIGKILL')
      console.log('isolated server interrupted after 16 verified exports')
    }else{
      assert.equal(report.state,'attention')
      assert.deepEqual(report.counts,{done:18,failed:1})
      assert.equal(report.items[18].name,'queue-bad.jpg')
      assert.equal(readFileSync(paths[18],'utf8'),'damaged fixture')
      writeFileSync(paths[18],readFileSync(paths[2]))
      await task({action:'retry',job})
      const final=await poll()
      assert.equal(final.state,'complete')
      assert.equal(final.counts.done,19)
      assert.deepEqual(final.items.slice(0,18),report.items.slice(0,18))
      assert.equal(new Set(final.items.map(i=>i.op)).size,19)
      for(const item of final.items){
        const out=readFileSync(join(project,item.output))
        const receipt=await call('get_operation',{operation_id:item.op},'EXPORTED')
        assert.equal(digest(out),receipt.sha256)
        const meta=await sharp(out).metadata()
        assert.deepEqual([meta.width,meta.height],[receipt.width,receipt.height])
      }
      console.log('queue verified 19 deliveries',final.items.filter(i=>i.checks).length,'quality flags')
    }
  } else if(['auto','wb','denoise'].includes(action)||bokeh){
    const work=await openCopy(action==='denoise'?'canon.cr2':'ski.jpg')
    const before=await render(work)
    const spec=action==='denoise'?{type:action,amount:35}:bokeh?{type:'blur',amount:35,bokeh}:{type:action}
    const result=await call('apply_native_develop',{...op(work),action:spec,allow_module_switch:true},'APPLIED')
    const final=await read()
    assert.equal(final.revision,result.revision)
    assert.equal(final.photoId,work.photoId)
    assert.notEqual(before.sha256,(await render(final)).sha256)
    const out=await call('export_photos',op(final),'EXPORTED')
    assert.equal(digest(readFileSync(join(project,out.relativePath))),out.sha256)
  } else if(action==='roundtrip'){
    const name='round'+randomBytes(4).toString('hex')
    const file=name+'.xmp'
    const preset=(preset,status)=>call('personal_presets',{preset},status)
    const work=await openCopy('portrait.jpg')
    const xml='<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"><rdf:Description crs:Texture="12" crs:Dehaze="4"/><rdf:Description crs:Exposure2012="0.18" crs:AutoLateralCA="True"/></rdf:RDF>'
    writeFileSync(join(project,file),xml,{flag:'wx'})
    const input=await preset({action:'inspect',file},'INSPECTED')
    assert.deepEqual(input.unsupported,[])
    assert.deepEqual(input.extra,{Texture:12,Dehaze:4,AutoLateralCA:1})
    assert.deepEqual(input.settings,{exposure:0.18})
    await preset({action:'import',name,file},'SAVED')
    const result=await preset({action:'xmp',name},'XMP')
    const output=name+'out.xmp'
    writeFileSync(join(project,output),result.xml,{flag:'wx'})
    assert.deepEqual(await preset({action:'inspect',file:output},'INSPECTED'),input)
    const before=await render(work)
    const changed=await preset({action:'apply',name,...op(work)},'APPLIED')
    assert.notEqual(before.sha256,(await render(changed)).sha256)
    await call('export_photos',op(changed),'EXPORTED')
  } else if(action==='reference'){
    const name='ref'+randomBytes(4).toString('hex')
    const source=await openCopy('portrait.jpg')
    const values={Texture:12,Dehaze:4}
    const applied=await call('apply_develop_panel',{...op(source),values},'APPLIED')
    const capture=(p,name)=>call('personal_presets',{preset:{action:'capture',...pin(p),name,fields:Object.keys(values)}},'SAVED')
    assert.deepEqual((await capture(applied,name)).extra,values)
    const target=await openCopy('ski.jpg')
    const restore=name+'r'
    const saved=await capture(target,restore)
    const apply=(p,name)=>call('personal_presets',{preset:{action:'apply',...op(p),name}},'APPLIED')
    const changed=await apply(target,name)
    const check=async expected=>{
      const {panel}=(await read()).professional
      for(const [key,value] of Object.entries(expected)) assert.equal(panel[key],value)
    }
    await check(values)
    await apply(changed,restore)
    await check(saved.extra)
  } else if(action==='fine'){
    const work=await openCopy('portrait.jpg')
    const g=await call('apply_gradient',{...op(work),gradient:'radial',points:[12,10,78,89],feather:70,angle:12,localExposure:0.1},'APPLIED')
    const before=await render(g)
    const sliders={highlights:-15,shadows:12,whites:-8,blacks:5}
    const changed=await adjust(g,{type:'light',index:1,...sliders})
    const group=(await read()).professional.groups[0]
    for(const [k,v] of Object.entries(sliders)) assert.equal(group[k],v)
    assert.notEqual(before.sha256,(await render(changed)).sha256)
    await call('export_photos',op(changed),'EXPORTED')
  } else if(action==='local'){
    const work=await openCopy('ski.jpg')
    const g=await call('apply_gradient',{...op(work),gradient:'radial',points:[10,10,72,82],feather:75,angle:15,localExposure:0.15},'APPLIED')
    const before=await render(g)
    const sliders={texture:-20,clarity:5,saturation:10,contrast:8}
    const changed=await adjust(g,{type:'detail',index:1,...sliders})
    const group=(await read()).professional.groups[0]
    for(const [k,v] of Object.entries(sliders)) assert.equal(group[k],v)
    assert.notEqual(before.sha256,(await render(changed)).sha256)
    await call('export_photos',op(changed),'EXPORTED')
  } else if(['sixteen','full16','recover16'].includes(action)){
    const files='dark.jpg light.jpg ski.jpg hdr.jpg portrait.jpg phone.heic cold.heic range.heic test700.nef test1042.dng test647.arw eos.cr3 canon.cr2 lumix.rw2 olympus.orf fuji.raf'.split(' ')
    const paths=files.map(file=>join(project,file))
    const checkpoint=join(root,'full16.json')
    const completed=action==='recover16'?JSON.parse(readFileSync(checkpoint,'utf8')):[]
    if(action==='recover16'){
      assert.equal(completed.length,8)
      await call('resume_project_batch',{paths:[...paths].reverse(),completed},'RESUME_REVIEW_REQUIRED')
      await call('resume_project_batch',{paths,completed},'PROJECT_READY')
    } else await call('open_project_batch',{paths},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    let p=await read()
    const start=completed.length
    for(const [i,file] of files.slice(start).entries()){
      assert.deepEqual(p.batch,{index:i+1,total:16-start})
      assert.equal(p.fileName,file)
      assert.equal(p.virtualCopy,false)
      if(action!=='sixteen'){
        const work=await copy(p)
        const before=await render(work)
        const values={Texture:8,Highlights2012:-18,Shadows2012:15,Vibrance:6,Exposure2012:file==='dark.jpg'?0.35:-0.1}
        const changed=await call('apply_develop_panel',{...op(work),values},'APPLIED')
        const after=await read()
        assert.equal(after.revision,changed.revision)
        for(const [k,v] of Object.entries(values)) assert.equal(after.professional.panel[k],v)
        assert.notEqual(before.sha256,(await render(changed)).sha256)
        const args=op(changed)
        const out=await call('export_photos',args,'EXPORTED')
        const data=readFileSync(join(project,out.relativePath))
        assert.equal(digest(data),out.sha256)
        const image=await sharp(data).metadata()
        assert.deepEqual([image.width,image.height],[out.width,out.height])
        completed.push(args.operation_id)
        writeFileSync(checkpoint,JSON.stringify(completed),{flush:true})
        if(action==='full16'&&completed.length===8){
          assert.ok(transport.pid>1)
          process.kill(transport.pid,'SIGKILL')
          console.log('interrupted isolated server after 8 verified exports')
          break
        }
      }
      p=await call('next_project_photo',{expected_scope:p.catalog},i+start===15?'BATCH_COMPLETE':'SINGLE')
    }
    if(action==='recover16') await call('resume_project_batch',{paths,completed},'BATCH_COMPLETE')
  } else if(Object.hasOwn(panels,action)){
    const [file,values]=panels[action]
    await call('open_project_photo',{path:join(project,file)},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    const base=await read()
    assert.equal(base.fileName,file)
    assert.equal(base.virtualCopy,false)
    const panel=p=>Object.fromEntries(Object.keys(values).map(k=>[k,p.professional.panel[k]]))
    console.log('initial',panel(base))
    const work=await copy(base)
    const before=await render(work)
    const args={...op(work),values}
    const applied=await call('apply_develop_panel',args,'APPLIED')
    const final=await read()
    console.log('actual',panel(final))
    assert.deepEqual(panel(final),values)
    assert.equal(final.revision,applied.revision)
    assert.equal(final.photoId,work.photoId)
    assert.notEqual(before.sha256,(await render(final)).sha256)
    const out=await call('export_photos',op(final),'EXPORTED')
    assert.equal(digest(readFileSync(join(project,out.relativePath))),out.sha256)
    console.log('size',base.width,base.height,out.width,out.height)
    if(action==='framing') assert.ok(out.width<base.width&&out.height<base.height)
    else assert.deepEqual([out.width,out.height],[base.width,base.height])
  } else if(action==='interrupt'){
    const path=join(project,'portrait.jpg')
    await call('open_project_photo',{path},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    const base=await read()
    assert.equal(base.fileName,'portrait.jpg')
    const request=join(workspace,'request')
    assert.ok(!existsSync(request))
    const control=new AbortController()
    const pending=client.callTool({name:'render_preview',arguments:pin(base)},{signal:control.signal})
    for(let i=0;i<300&&!existsSync(request);i++) await delay(10)
    assert.ok(existsSync(request))
    control.abort()
    await assert.rejects(pending)
    for(let i=0;i<400&&existsSync(request);i++) await delay(25)
    assert.ok(!existsSync(request))
    console.log('cancelled preview cleared')
    const reading=read().catch(()=>null)
    for(let i=0;i<300&&!existsSync(request);i++) await delay(10)
    assert.ok(existsSync(request))
    assert.ok(transport.pid>1)
    process.kill(transport.pid,'SIGKILL')
    await reading
    assert.ok(existsSync(request))
    console.log('isolated reader interrupted')
  } else if(action==='portrait'||action==='edges'){
    const portrait=action==='portrait'
    const file=portrait?'portrait.jpg':'ski.jpg'
    await call('open_project_photo',{path:join(project,file)},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    const base=await read()
    assert.equal(base.fileName,file)
    const work=await copy(base)
    const before=await render(work)
    let result
    if(portrait){
      const name='rc'+randomBytes(5).toString('hex')
      const saved=await call('personal_presets',{preset:{action:'import',file:'rc.readyphoto.xmp',name}},'SAVED')
      assert.equal(saved.extra.ConvertToGrayscale,0)
      const preset={action:'apply',name,...op(work)}
      result=await call('personal_presets',{preset},'APPLIED')
      const receipt=await call('get_operation',{operation_id:preset.operation_id},'APPLIED')
      assert.equal(receipt.revision,result.revision)
      assert.equal((await read()).professional.texture,-5)
    }else{
      const masked=await call('create_ai_mask',{...op(work),ai:'subject',allow_module_switch:true},'APPLIED')
      const selected=await read()
      assert.equal(selected.maskCount,base.maskCount+1)
      result=await adjust(masked,{type:'mask',index:selected.maskCount,exposure:-0.65})
    }
    const final=await render(result)
    assert.notEqual(final.sha256,before.sha256)
    const points=portrait?[{x:0.40,y:0.217},{x:0.48,y:0.22}]:[{x:0.5,y:0.50},{x:0.1,y:0.1},{x:0.9,y:0.8}]
    const pair=await call('compare_previews',{revisions:[before.revision,final.revision],points,radius:5},'COMPARED')
    console.log('patches',JSON.stringify(pair.samples[1].patches))
    assert.equal(pair.samples[1].patches.length,points.length)
    const out=await call('export_photos',op(result),'EXPORTED')
    assert.equal(digest(readFileSync(join(project,out.relativePath))),out.sha256)
  } else if(action==='look'||action==='extended'){
    const extended=action==='extended'
    const name='proof'+randomBytes(4).toString('hex')
    const preset=(preset,status)=>call('personal_presets',{preset},status)
    const inspected=await preset({action:'inspect',file:'unsupported.readyphoto.xmp'},'INSPECTED')
    assert.deepEqual(inspected.unsupported,['CameraProfile'])
    assert.equal(inspected.extra.Texture,25)
    const unsupported=await preset({action:'import',file:'unsupported.readyphoto.xmp',name},'UNSUPPORTED_PRESET_FIELDS')
    assert.deepEqual(unsupported.unsupported,['CameraProfile'])
    const saved=await preset({action:'import',file:extended?'extended.readyphoto.xmp':'look.readyphoto.xmp',name},'SAVED')
    assert.equal(saved.extra.Texture,25)
    await call('open_project_photo',{path:join(project,'ski.jpg')},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    const base=await read()
    assert.equal(base.fileName,'ski.jpg')
    const p=await copy(base)
    const before=await render(p)
    const applied=await preset({action:'apply',name,...op(p)},'APPLIED')
    const after=await read()
    assert.equal(after.develop.exposure,0.3)
    assert.equal(after.professional.texture,25)
    assert.equal(after.professional.hsl.blue[0],-7)
    assert.deepEqual(after.professional.curve,[0,0,128,136,255,255])
    const final=await render(applied)
    assert.notEqual(before.sha256,final.sha256)
    assert.equal(final.quality.space,'SDR_sRGB')
    const result=await call('compare_previews',{revisions:[before.revision,final.revision],points:[{x:0.5,y:0.5}]},'COMPARED')
    assert.ok(Array.isArray(result.samples[1].reviewAgainstFirst))
    console.log('quality',before.quality.p50,final.quality.p50,result.samples[1].reviewAgainstFirst)
    await call('export_photos',op(applied),'EXPORTED')
  } else if(action==='formats'||action==='cameras'){
    const errors=[]
    for(const name of action==='cameras'?['phone.heic','canon.cr2','eos.cr3','fuji.raf','olympus.orf','lumix.rw2']:['cold.heic','range.heic','test700.nef','test1042.dng','test647.arw']){
      if(process.env.ONLY && process.env.ONLY!==name) continue
      try{
        const meta=page.files.find(f=>f.name===name)
        console.log(name,meta)
        assert.ok(meta)
        await call('open_project_photo',{path:join(project,name)},'PROJECT_READY')
        assert.equal(session().catalog,catalog)
        const base=await read()
        assert.equal(base.fileName,name)
        assert.equal(base.virtualCopy,false)
        assert.equal(base.raw,!name.endsWith('.heic'))
        assert.equal(base.gainMap,name==='range.heic'||name==='phone.heic')
        let p=await copy(base)
        const hdr=base.gainMap||name==='test700.nef'
        if(hdr) p=await adjust(p,{type:'hdr'})
        const before=await render(p)
        p=await call('apply_develop_settings',{...op(p),settings:{exposure:hdr?-1:0.25}},'APPLIED')
        assert.equal((await read()).develop.exposure,hdr?-1:0.25)
        const final=await render(p)
        assert.notEqual(final.sha256,before.sha256)
        const paired=await call('compare_previews',{revisions:[before.revision,final.revision],points:[{x:0.5,y:0.5}]},'COMPARED')
        console.log('review',name,before.quality.p50,final.quality.p50,paired.samples[1].reviewAgainstFirst)
        for(const high of hdr?[true,false]:[false]){
          const out=await call('export_photos',{...op(p),hdr:high},'EXPORTED')
          const bytes=readFileSync(join(project,out.relativePath))
          assert.equal(digest(bytes),out.sha256)
          const image=await sharp(bytes).metadata()
          console.log(name,image.width,image.height,!!image.gainMap)
          assert.equal(!!image.gainMap,high)
        }
      }catch(e){console.log('failed',name,e.message.slice(0,140));errors.push(name)}
    }
    assert.deepEqual(errors,[])
  } else if(action==='workflow'||action==='recall'){
    const open=async file=>{
      await call('open_project_photo',{path:join(project,file)},'PROJECT_READY')
      assert.equal(session().catalog,catalog)
      const base=await read()
      assert.equal(base.fileName,file)
      assert.equal(base.virtualCopy,false)
      return base
    }
    const state=join(root,'workflow.json')
    const preset=(preset,status)=>call('personal_presets',{preset},status)
    const base=await open('ski.jpg')
    if(action==='workflow'){
      const files=['dark.jpg','light.jpg','ski.jpg'].map(file=>({file,subject:file==='ski.jpg'?undefined:'chart'}))
      const result=await call('group_project_photos',{files},'GROUPED')
      assert.ok(result.groups.length>=2)
      const ski=result.groups.flatMap(g=>g.photos).find(p=>p.file==='ski.jpg')
      assert.ok(ski.labels.length)
      console.log('Vision',ski.labels)
      const imported=await preset({action:'import',file:'chart.readyphoto.xmp',name:'chart'+randomBytes(4).toString('hex')},'SAVED')
      assert.deepEqual(imported.settings,{exposure:0.3,shadows:11})
      assert.equal(imported.extra.Texture,25)
      let p=await copy(base)
      p=await call('apply_gradient',{...op(p),gradient:'radial',points:[10,10,72,82],localExposure:0.15},'APPLIED')
      p=await adjust(p,{type:'rename',index:1,name:'雪地高光'})
      assert.equal((await read()).professional.groups[0].name,'雪地高光')
      p=await adjust(p,{type:'named',name:'雪地高光',exposure:-0.45})
      const label=(await read()).professional.groups[0]
      assert.equal(label.exposure,-0.45)
      const name='雪景'+randomBytes(4).toString('hex')
      await preset({action:'save',name,settings:{exposure:0.22,shadows:12}},'SAVED')
      await preset({action:'save',name,settings:{exposure:0}},'PRESET_EXISTS')
      const err=await call('apply_creative',{...op(p),adjustment:{type:'named',name:'不存在',exposure:1}},'INVALID_SETTINGS')
      assert.ok(err.failureId)
      writeFileSync(state,JSON.stringify({name,id:p.photoId,failure:err.failureId}))
      const first=await render(p)
      const second=await copy(await open('dark.jpg'))
      const applied=await preset({action:'apply',name,...op(second)},'APPLIED')
      assert.equal((await read()).develop.shadows,12)
      await render(applied)
      const photos=[first,applied].map(({revision},i)=>({revision,points:[{x:0.4+i*0.1,y:0.5}]}))
      const compared=await call('compare_project_previews',{photos},'COMPARED')
      assert.deepEqual(compared.samples.map(s=>s.file),['ski.jpg','dark.jpg'])
      assert.notDeepEqual(compared.samples[0].rgb,compared.samples[1].rgb)
      await call('compare_previews',{revisions:photos.map(s=>s.revision),points:photos[0].points},'PREVIEW_MISMATCH')
      await call('export_photos',op(applied),'EXPORTED')
    }else{
      const {name,id,failure}=JSON.parse(readFileSync(state,'utf8'))
      const v=base.professional.variants.find(v=>v.id===id)
      assert.ok(v)
      await call('create_virtual_copy',{...op(base),from_version:v},'CREATED')
      const group=(await read()).professional.groups[0]
      assert.equal(group.name,'雪地高光')
      assert.equal(group.exposure,-0.45)
      assert.ok((await preset({action:'list'},'PRESETS')).items.some(s=>s.name===name))
      assert.ok((await call('project_failures',{},'FAILURES')).items.some(s=>s.id===failure))
      const after=await call('project_failures',{dismiss:failure},'FAILURES')
      assert.ok(!after.items.some(s=>s.id===failure))
    }
  } else if(action==='batch'||action==='resume'){
    const paths=['dark.jpg','light.jpg'].map(n=>join(project,n))
    const checkpoint=join(root,'checkpoint')
    if(action==='batch'){
      await call('open_project_batch',{paths},'PROJECT_READY')
      const base=await read()
      assert.equal(base.fileName,'dark.jpg')
      const p=await adjust(await copy(base),{type:'preset',name:'portrait'})
      const args=op(p)
      await call('export_photos',args,'EXPORTED')
      writeFileSync(checkpoint,args.operation_id)
    } else {
      const completed=[readFileSync(checkpoint,'utf8')]
      await call('resume_project_batch',{paths:[...paths].reverse(),completed},'RESUME_REVIEW_REQUIRED')
      await call('resume_project_batch',{paths,completed},'PROJECT_READY')
      assert.equal(session().catalog,catalog)
      const base=await read()
      assert.equal(base.fileName,'light.jpg')
      assert.equal(base.virtualCopy,false)
      const p=await adjust(await copy(base),{type:'preset',name:'soft'})
      const out=await call('export_photos',op(p),'EXPORTED')
      assert.equal(digest(readFileSync(join(project,out.relativePath))),out.sha256)
    }
  } else {
    const name=action==='hdr'?'hdr.jpg':action==='masks'?'light.jpg':'ski.jpg'
    await call('open_project_photo',{path:join(project,name)},'PROJECT_READY')
    assert.equal(session().catalog,catalog)
    const base=await read()
    assert.equal(base.virtualCopy,false)
    assert.equal(base.fileName,name)
    if(action==='open') process.exitCode=0
    else if(action==='version'){
      const v=base.professional.variants[0]
      assert.ok(v)
      const derived=await call('create_virtual_copy',{...op(base),from_version:v},'CREATED')
      assert.equal(derived.sourcePhotoId,v.id)
    } else {
      let p=await copy(base)
      if(action==='tone'){
        await render(p)
        const revisions=[p.revision]
        p=await adjust(p,{type:'curve',values:[3,55,132,202,251]})
        assert.deepEqual((await read()).professional.curve,[0,3,64,55,128,132,192,202,255,251])
        await render(p);revisions.push(p.revision)
        p=await adjust(p,{type:'hsl',color:'blue',hue:-5,saturation:12,luminance:-8})
        assert.deepEqual((await read()).professional.hsl.blue,[-5,12,-8])
        p=await adjust(p,{type:'preset',name:'landscape'})
        await render(p);revisions.push(p.revision)
        const result=await call('compare_previews',{revisions,points:[{x:0.5,y:0.5},{x:0.25,y:0.3}]},'COMPARED')
        assert.equal(result.samples.length,3)
        assert.ok(result.samples[0].clipping.pixels>0)
        assert.notDeepEqual(result.samples[0].rgb,result.samples[2].rgb)
        await adjust(p,{type:'collection',key:'proof'})
      } else if(action==='masks'){
        for(let i=0;i<19;i++) p=await call('apply_gradient',{...op(p),gradient:'radial',points:[5+i,5,60+i,80],localExposure:0.05},'APPLIED')
        const original=await read()
        assert.equal(original.maskCount,19)
        p=await copy(original)
        const before=await render(p)
        p=await adjust(p,{type:'mask',index:11,exposure:-0.85})
        const groups=(await read()).professional.groups
        original.professional.groups[10].exposure=-0.85
        assert.deepEqual(groups,original.professional.groups)
        assert.notEqual(before.sha256,(await render(p)).sha256)
      } else if(action==='hdr'){
        assert.ok(base.gainMap)
        p=await adjust(p,{type:'hdr'})
        assert.equal(p.readback.professional.hdr,true)
        p=await call('apply_develop_settings',{...op(p),settings:{exposure:-1}},'APPLIED')
        await render(p)
        const high=await call('export_photos',{...op(p),hdr:true},'EXPORTED')
        assert.ok((await sharp(join(project,high.relativePath)).metadata()).gainMap)
      } else {
        assert.ok(['subject','sky','background'].includes(action))
        p=await call('create_ai_mask',{...op(p),ai:action,allow_module_switch:true},'APPLIED')
        const selected=await read()
        assert.equal(selected.professional.groups.at(-1).kind,'ai')
        p=await adjust(p,{type:'mask',index:selected.maskCount,exposure:0.5})
        await render(p)
      }
      const out=await call('export_photos',op(p),'EXPORTED')
      const bytes=readFileSync(join(project,out.relativePath))
      assert.equal(digest(bytes),out.sha256)
      assert.ok(!(await sharp(bytes).metadata()).gainMap)
    }
  }
} finally {await client.close()}
