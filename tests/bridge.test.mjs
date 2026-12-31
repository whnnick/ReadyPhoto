import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, symlinkSync, writeFileSync, chmodSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepare, probe } from '../dist/bridge.js'

function lab(t) {
  const home = mkdtempSync(join(tmpdir(), 'readyphoto-'))
  t.after(() => rmSync(home, {recursive:true, force:true}))
  return join(home, '隔离 lab')
}
test('no auto-setup, no host launch, bounded timeout and exclusive owner', async t => {
  const root = lab(t)
  assert.equal((await probe(root)).status,'LAB_UNAVAILABLE')
  prepare(root)
  const pending = probe(root, 180)
  assert.equal((await probe(root)).status,'BUSY')
  assert.equal((await pending).status,'DISCONNECTED')
  assert.equal((await probe(root, 80)).status,'DISCONNECTED')
})
test('refuse unsafe lab and links', {skip:process.platform==='win32'}, async t=>{
  const root = lab(t)
  prepare(root)
  chmodSync(root,0o755)
  assert.equal((await probe(root)).status,'LAB_UNAVAILABLE')
  chmodSync(root,0o700)
  symlinkSync(root,root+'link')
  assert.equal((await probe(root+'link')).status,'LAB_UNAVAILABLE')
  symlinkSync(join(root,'victim'),join(root,'request'))
  assert.equal((await probe(root)).status,'BUSY')
})
test('untrusted discovery cannot supply ports',async t=>{
  const root=lab(t)
  prepare(root)
  const pending=probe(root,500)
  const id=readFileSync(join(root,'request'),'utf8').split(' ')[0]
  writeFileSync(join(root,id+'.ports'),'1 2 invalid')
  assert.equal((await pending).status,'REJECTED')
})

test('cancellation before host connection releases the request for the next probe',async t=>{
  const root=lab(t)
  prepare(root)
  const controller=new AbortController()
  const pending=probe(root,4000,'status',undefined,controller.signal)
  controller.abort()
  assert.equal((await pending).status,'CANCELLED')
  assert.equal((await probe(root,90)).status,'DISCONNECTED')
})

test('a trusted reopen reclaims only expired requests beyond the cleanup grace period',async t=>{
  const {releaseRequest}=await import('../dist/bridge.js')
  const root=lab(t)
  prepare(root)
  const path=join(root,'request')
  for(const age of [0,4000,6000]){
    const text=['a'.repeat(32),Date.now()-age,'b'.repeat(64),'P','c'.repeat(64)].join(' ')
    writeFileSync(path,text)
    releaseRequest(root)
    if(age<5000) assert.equal(readFileSync(path,'utf8'),text)
    else assert.throws(()=>readFileSync(path),{code:'ENOENT'})
  }
})
