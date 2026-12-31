import {digest} from '../dist/session.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {creativeInput,command} from '../dist/edits.js'
import {compare, inventory, remaining} from '../dist/studio.js'
import sharp from 'sharp'
import {writeFileSync,mkdtempSync,realpathSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('creative settings are explicit, bounded and fit authenticated frames',()=>{
  const pin={operation_id:'a'.repeat(32),photo_id:'1'.repeat(19),expected_revision:'b'.repeat(64)}
  for(const adjustment of [{type:'curve',values:[0,45,120,210,255]},{type:'hsl',color:'blue',hue:-100,saturation:100,luminance:-100},{type:'mask',index:19,exposure:-0.25},{type:'preset',name:'portrait'},{type:'collection',key:'a'.repeat(24)}]){
    const frame=command(creativeInput.parse({...pin,adjustment}))
    assert.match(frame,/^[a-z0-9 -]{1,176}$/)
  }
  for(const adjustment of [{type:'curve',values:[0,255]},{type:'preset',name:'../p'},{type:'mask',index:0,exposure:1},{type:'collection',key:'../x'},{type:'hdr',raw:true}])
    assert.ok(!creativeInput.safeParse({...pin,adjustment}).success)
})

test('sample same pixels on three versions and reject geometry drift',async()=>{
  const image=await sharp({create:{width:10,height:10,channels:3,background:'red'}}).png().toBuffer()
  const item={geometry:'test',width:10,height:10,image,revision:'r',photoId:'1'}
  const results=await compare([item,item,item],[{x:1,y:0}])
  assert.deepEqual(results[2].rgb,[[255,0,0]])
  assert.deepEqual(results[0].clipping,{anyChannelZero:100,anyChannelMax:100,pixels:100})
  await assert.rejects(compare([item,{...item,width:8}],[]))
  await assert.rejects(compare([item,{...item,geometry:'crop'}],[]))
  await assert.rejects(compare([{...item,geometry:undefined}],[]))
})

test('inventory ignores links and outputs and filters dimensions',async t=>{
  const dir=mkdtempSync(join(realpathSync(tmpdir()),'rp-list-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const name of ['one.jpg','one_Final.jpg']) await sharp({create:{width:20,height:10,channels:3,background:'red'}}).jpeg().toFile(join(dir,name))
  symlinkSync(join(dir,'one.jpg'),join(dir,'alias.jpg'))
  assert.deepEqual((await inventory(dir,{orientation:'landscape',offset:0})).files.map(f=>f.name),['one.jpg'])
})

test('resume checks the ordered prefix, trust, original and delivered bytes',t=>{
  const dir=mkdtempSync(join(realpathSync(tmpdir()),'rp-resume-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const op='a'.repeat(32),id='b'.repeat(64),hash=digest('export')
  const paths=['a.jpg','b.jpg'].map(n=>join(dir,n))
  const output=join(dir,'a_Final.jpg')
  const args={paths,completed:[op]}
  writeFileSync(paths[0],'source')
  writeFileSync(output,'export')
  writeFileSync(join(dir,'operation-'+op+'.m05'),id+'\nEXPORTED direct 20 10 '+hash+'\n')
  writeFileSync(join(dir,'completed-'+op),digest([id,paths[0],digest('source'),hash].join('\n')))
  assert.deepEqual(remaining(dir,dir,id,args),[paths[1]])
  assert.throws(()=>remaining(dir,dir,id,{...args,paths:[...paths].reverse()}))
  assert.throws(()=>remaining(dir,dir,'c'.repeat(64),args))
  writeFileSync(output,'changed')
  assert.throws(()=>remaining(dir,dir,id,args))
  writeFileSync(output,'export')
  writeFileSync(paths[0],'changed')
  assert.throws(()=>remaining(dir,dir,id,args))
})

test('mask detail targets a single group without overwriting unspecified sliders',()=>{
  const pin={operation_id:'a'.repeat(32),photo_id:'1'.repeat(19),expected_revision:'b'.repeat(64)}
  const adjustment={type:'detail',index:2,texture:-20,saturation:12}
  assert.match(command(creativeInput.parse({...pin,adjustment})),/ detail 2 -20 x 12 x$/)
  for(const bad of [{type:'detail',index:1},{...adjustment,index:65},{...adjustment,contrast:101}])
    assert.ok(!creativeInput.safeParse({...pin,adjustment:bad}).success)
})

test('controller actions require opt-in, typed values and exact operation binding',async()=>{
  const {controllerInput}=await import('../dist/edits.js')
  const pin={operation_id:'c'.repeat(32),photo_id:'123',expected_revision:'d'.repeat(64),allow_module_switch:true}
  const encode=action=>command(controllerInput.parse({...pin,action}))
  for(const action of [{type:'auto'},{type:'wb'},{type:'denoise',amount:35},{type:'blur',amount:40,bokeh:'circle'}]){
    assert.match(encode(action),/^ai [a-f0-9 ]+ control [a-z0-9 ]+$/)
    assert.ok(!controllerInput.safeParse({...pin,allow_module_switch:false,action}).success)
  }
  assert.notEqual(encode({type:'denoise',amount:10}),encode({type:'denoise',amount:11}))
  for(const action of [{type:'denoise',amount:0},{type:'denoise',amount:101},{type:'auto',key:'arbitrary'},
    {type:'blur',amount:120,bokeh:'circle'},{type:'blur',amount:2,bokeh:'unknown'}]) assert.throws(()=>encode(action))
})

test('radial geometry is bounded and cannot be attached to another mask kind',async()=>{
  const {gradientInput}=await import('../dist/edits.js')
  const pin={operation_id:'c'.repeat(32),photo_id:'1'.repeat(19),expected_revision:'d'.repeat(64),
    gradient:'radial',points:[10,10,100,100],localExposure:-2,feather:100,angle:-90}
  assert.ok(command(gradientInput.parse(pin)).length<=176)
  assert.match(command(gradientInput.parse(pin)),/ f 100 -90$/)
  for(const patch of [{angle:91},{feather:-1},{gradient:'linear'},{gradient:'a'.repeat(32),points:undefined}])
    assert.throws(()=>gradientInput.parse({...pin,...patch}))
})
