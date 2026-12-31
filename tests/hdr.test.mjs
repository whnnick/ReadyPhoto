import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { prepare, probe } from '../dist/bridge.js'
import { hasGainMap } from '../dist/range.js'

test('gain-map evidence blocks SDR-only commands before dispatch, including incomplete metadata',async t=>{
  const root=mkdtempSync(join(tmpdir(),'rp-hdr-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  prepare(root)
  mkdirSync(join(root,'test','a'),{recursive:true})
  writeFileSync(join(root,'test','ReadyPhoto-M0.lrcat'),'catalog')
  const jpg=await sharp({create:{width:8,height:8,channels:3,background:'white'}}).jpeg().toBuffer()
  assert.equal(hasGainMap(jpg,await sharp(jpg).metadata()),false)
  assert.equal(hasGainMap(jpg,{gainMap:{}}),true)
  const target={photo_id:'2',expected_revision:'a'.repeat(64)}
  const copy={...target,operation_id:'b'.repeat(32)}
  for(const hint of ['MPF\0','hdrgm:GainMapMax','urn:iso:std:iso:ts:21496:-1','http://ns.adobe.com/hdr-gain-map/1.0/']) {
    const data=Buffer.concat([jpg.subarray(0,2),Buffer.from([255,226,0,hint.length+2]),Buffer.from(hint),jpg.subarray(2)])
    writeFileSync(join(root,'test','a','sample.jpg'),data)
    for(const op of [target,copy,{...copy,export:true}])
      assert.equal((await probe(root,200,op)).status,'UNSUPPORTED_HDR')
    assert.ok(!existsSync(join(root,'request')))
    assert.ok(!existsSync(join(root,'operation-'+copy.operation_id+'.m05')))
  }
})
