import test from 'node:test'
import assert from 'node:assert/strict'
import { newApproval } from '../dist/background.js'

test('only a fresh approval minimizes, never reconnect, renewal or advance',()=>{
  const approved=newApproval('existing')
  const grant={scope:'existing',catalog:'/test.lrcat',end:Date.now()+1800000}
  assert.equal(approved(grant),undefined)
  assert.equal(approved({status:'PLUGIN_DISCONNECTED'}),undefined)
  assert.equal(approved({...grant,scope:'first',batch:{index:1,total:8}}),grant.catalog)
  assert.equal(approved({...grant,scope:'first',end:grant.end+100}),undefined)
  assert.equal(approved({...grant,scope:'second',batch:{index:2,total:8}}),undefined)
  assert.equal(approved({...grant,scope:'next'}),grant.catalog)
})

test('automatic changes within a trusted project leave the user window alone',()=>{
  const approve=newApproval()
  const grant={scope:'a',catalog:'/lab.lrcat',trustId:'trust'}
  assert.equal(approve(grant),grant.catalog)
  assert.equal(approve({...grant,scope:'b'}),undefined)
  assert.equal(approve({...grant,scope:'c',trustId:'other'}),grant.catalog)
})
