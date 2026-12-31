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
    if(stage==='corrected') assert.equal(decision(job,id,{ticket,action:'correct',values:{Texture:5}}).status,'INVALID_DECISION')
    assert.equal(decision(job,id,{ticket,action:'accept'}).status,'DECISION_ACCEPTED')
    assert.equal((await pending).action,'accept')
  }
})
