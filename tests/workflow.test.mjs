import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync,writeFileSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
import {creativeInput,command} from '../dist/edits.js'
import {groups,presets,recordFailure,failures} from '../dist/workflow.js'
const key='c'.repeat(64)
const pin={operation_id:'a'.repeat(32),photo_id:'1'.repeat(19),expected_revision:'b'.repeat(64)}
function dir(t){
  const path=mkdtempSync(join(realpathSync(tmpdir()),'rp-work-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  return path
}
test('Unicode mask names fit the authenticated command and reject unsafe names',()=>{
  for(const name of ['天空高光区域','Snow']){
    for(const adjustment of [{type:'rename',index:64,name},{type:'named',name,exposure:-1.85}]){
      assert.match(command(creativeInput.parse({...pin,adjustment})),/^[a-z0-9 -]{1,176}$/)
    }
  }
  for(const name of ['',' x','a\nb','雪'.repeat(7)])
    assert.ok(!creativeInput.safeParse({...pin,adjustment:{type:'rename',index:1,name}}).success)
})
test('personal settings are private, immutable and validated on import',t=>{
  const root=dir(t),project=dir(t)
  const settings={exposure:0.25,shadows:8}
  const save={action:'save',name:'雪地',settings}
  assert.equal(presets(root,project,key,save).status,'SAVED')
  assert.throws(()=>presets(root,project,key,save))
  assert.deepEqual(presets(root,project,key,{action:'list'}).items[0].settings,settings)
  assert.equal(presets(root,project,'d'.repeat(64),{action:'list'}).items.length,0)
  const file=join(project,'sample.readyphoto.json')
  writeFileSync(file,JSON.stringify({...settings,script:'bad'}))
  const load={action:'import',name:'sample',file:'sample.readyphoto.json'}
  assert.throws(()=>presets(root,project,key,load))
  rmSync(file);symlinkSync(join(project,'other'),file)
  assert.throws(()=>presets(root,project,key,load))
})
test('group by measured light and supplied subject without writing pixels',async t=>{
  const project=dir(t)
  const files=['black','white','gray']
  for(const background of files) await sharp({create:{width:30,height:20,channels:3,background}}).jpeg().toFile(join(project,background+'.jpg'))
  const result=await groups(project,files.map(name=>({file:name+'.jpg',subject:'snow'})))
  assert.equal(result.groups.length,3)
  assert.ok(result.groups.every(g=>g.subject==='snow'))
  await assert.rejects(groups(project,[{file:'../outside.jpg'}]))
})
test('failed work survives restart and dismissal never replays writes',t=>{
  const root=dir(t)
  const item=recordFailure(root,key,['a.jpg'],'edit','STALE_REVISION',pin.operation_id)
  assert.equal(failures(root,key,{}).items[0].id,item)
  assert.equal(failures(root,'d'.repeat(64),{}).items.length,0)
  assert.equal(failures(root,key,{dismiss:item}).items.length,0)
})
test('panel capture stores only selected values and reuses the checked preset wire',t=>{
  const root=dir(t),project=dir(t)
  const capture={action:'capture',name:'Reference',fields:['Texture','Dehaze']}
  assert.throws(()=>presets(root,project,key,capture,{Texture:8}))
  const saved=presets(root,project,key,capture,{Texture:8,Dehaze:-2,RedHue:24})
  assert.deepEqual(saved.extra,{Texture:8,Dehaze:-2})
  assert.equal(presets(root,project,key,{action:'apply',name:'Reference'}).wire,'Dehaze -2\nTexture 8')
  assert.throws(()=>presets(root,project,key,{...capture,name:'bad',fields:['Temperature']},{Temperature:5400}))
})

test('XMP output contains only validated fields and curve points',t=>{
  const root=dir(t),project=dir(t)
  const action={action:'capture',name:'Reference',fields:['Texture','ToneCurvePV2012']}
  presets(root,project,key,action,{Texture:10,ToneCurvePV2012:[0,0,255,245]})
  const {xml}=presets(root,project,key,{action:'xmp',name:'Reference'})
  assert.match(xml,/<crs:Texture>10<\/crs:Texture>/)
  assert.match(xml,/<rdf:li>255, 245<\/rdf:li>/)
  assert.ok(!xml.includes('Reference'))
})
