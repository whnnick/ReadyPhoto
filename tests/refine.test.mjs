import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,review,question,decision} from '../dist/refine.js'
const profile=[{name:'sample',guide:'test',values:{Contrast2012:5,Texture:2}}]
test('private styles accept photo-specific overrides and cannot crop or load arbitrary fields',()=>{
  assert.equal(plan(profile,{look:1,values:{Texture:6}},false).wire,'Contrast2012 5\nTexture 6')
  for(const args of [{look:2},{values:{CropAngle:1}},{values:{Bad:1}},{look:1,ai:{kind:'sky',exposure:-.25}}])
    assert.throws(()=>plan(profile,args,false))
})
test('visual decisions require the current ticket and the right stage',async()=>{
  const job='a'.repeat(32),id='test'
  const pending=question(job,id,{stage:'before'},Buffer.from('image'),()=>true)
  const msg=review(job,id)
  assert.equal(review(job,'other').status,'NO_FRAME')
  assert.equal(decision(job,id,{ticket:msg.ticket,action:'accept'}).status,'INVALID_DECISION')
  const reply={ticket:msg.ticket,action:'edit',values:{Texture:2}}
  assert.equal(decision(job,id,reply).status,'DECISION_ACCEPTED')
  assert.equal((await pending).action,'edit')
  assert.equal(decision(job,id,reply).status,'STALE_FRAME')
})

test('only a newly created AI mask is adjustable and a corrected frame must be reviewed',async()=>{
  const job='b'.repeat(32),id='trusted'
  for(const stage of ['after','corrected']){
    const pending=question(job,id,{stage},Buffer.from('frame'),()=>true)
    const {ticket}=review(job,id)
    assert.equal(decision(job,id,{ticket,action:'correct',maskExposure:.1}).status,'INVALID_DECISION')
    assert.equal(decision(job,id,{ticket,action:'accept'}).status,'DECISION_ACCEPTED')
    assert.equal((await pending).action,'accept')
  }
})

test('adaptive edits validate the whole mask list, protect inherited masks and support repeated review',async()=>{
  const job='c'.repeat(32),id='project'
  for(let round=1;round<=5;round++){
    const pending=question(job,id,{stage:'corrected',round,maskCount:63,masks:[{index:63,kind:'ai',exposure:.2}]},Buffer.from('preview'),()=>true)
    const {ticket}=review(job,id)
    const send=masks=>decision(job,id,{ticket,action:'correct',masks}).status
    const g={gradient:'radial',points:[10,20,30,40],localExposure:.1}
    for(const list of [[],[g,{index:62,exposure:.1}],[g,g],[{...g,points:[1,1]}],
      [{kind:'sky',exposure:.2}],[{index:63,exposure:.2}],[{index:63,exposure:.1},{index:63,exposure:.3}]])
      assert.equal(send(list),'INVALID_DECISION')
    assert.equal(send([g,{index:63,exposure:.1}]),'DECISION_ACCEPTED')
    assert.equal((await pending).masks.length,2)
  }
})
test('multiple permitted AI and gradient masks can be planned without global edits',()=>{
  const masks=[{kind:'subject',exposure:.1},{kind:'sky',exposure:-.1},
    ...Array.from({length:30},(_,i)=>({gradient:'linear',points:[0,i,0,i+1],localExposure:.1}))]
  assert.equal(plan([],{masks},true).masks.length,32)
  assert.throws(()=>plan([],{masks},false))
  assert.throws(()=>plan([],{masks},true,[],33))
})
