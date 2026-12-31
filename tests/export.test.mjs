import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { journal } from '../dist/edits.js'
import { deliver, exportReceipt } from '../dist/export.js'

const target={photo_id:'2',expected_revision:'a'.repeat(64),operation_id:'b'.repeat(32),export:true}
const jpeg=(width=8,offset='+08:00',profile='srgb')=>sharp({create:{width,height:4,channels:3,background:'red'}})
  .withIccProfile(profile).withExif({IFD2:{DateTimeOriginal:'2020:01:01 10:00:00',OffsetTimeOriginal:offset}}).jpeg().toBuffer()
test('only a verified native JPEG can publish, without replacing previous deliveries',async t=>{
  const root=mkdtempSync(join(tmpdir(),'rp-out-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const stage=join(root,'stage'), out=join(root,'exports')
  mkdirSync(stage)
  mkdirSync(join(root,'test','a'),{recursive:true})
  const source=await jpeg()
  writeFileSync(join(root,'test','a','sample.jpg'),source)
  writeFileSync(join(root,'test','ReadyPhoto-M0.lrcat'),'catalog')
  const run=async data=>{
    writeFileSync(join(stage,'a.jpg'),data)
    return deliver(root,stage,'EXPORT 2 '+target.expected_revision+' '+createHash('sha256').update(data).digest('hex'),target)
  }
  for (const data of [await jpeg(9),await jpeg(8,'+09:00'),await jpeg(8,'+08:00','p3'),source.subarray(0,100)])
    await assert.rejects(run(data))
  const path=join(out,'sample_Final.jpg')
  const direct=exportReceipt(await run(source),target)
  assert.equal(direct.relativePath,'exports/sample_Final.jpg')
  assert.deepEqual(readFileSync(path),source)
  rmSync(join(stage,'verified.tmp'))
  writeFileSync(path,'old')
  const receipt=await run(source)
  const result=exportReceipt(receipt,target)
  assert.equal(result.status,'EXPORTED')
  assert.deepEqual(readFileSync(join(root,result.relativePath)),source)
  assert.equal(readFileSync(path,'utf8'),'old')
  rmSync(join(stage,'verified.tmp'))
  await assert.rejects(run(source))
  rmSync(out,{recursive:true})
  symlinkSync(stage,out,'junction')
  rmSync(join(stage,'verified.tmp'))
  await assert.rejects(run(source))
})

test('an interrupted export receipt cannot authorize another publication',t=>{
  const root=mkdtempSync(join(tmpdir(),'rp-retry-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(join(root,'test','a'),{recursive:true})
  writeFileSync(join(root,'test','a','sample.jpg'),'fixture')
  writeFileSync(join(root,'test','ReadyPhoto-M0.lrcat'),'catalog')
  const pending=journal(root,target)
  pending.begin()
  pending.close()
  assert.equal(journal(root,target).cached,'UNKNOWN')
  assert.equal(journal(root,{...target,photo_id:'3'}).cached,'OPERATION_CONFLICT')
  assert.throws(()=>exportReceipt('EXPORTED ../ 1 2 '+target.expected_revision,target))
})

test('a metadata-free original needs no source tags but still requires a verified sRGB render',async t=>{
  const root=mkdtempSync(join(tmpdir(),'rp-no-tags-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(join(root,'test','a'),{recursive:true})
  writeFileSync(join(root,'test','ReadyPhoto-M0.lrcat'),'catalog')
  const original=await sharp(await jpeg()).jpeg({progressive:true}).toBuffer()
  writeFileSync(join(root,'test','a','sample.jpg'),original)
  const stage=join(root,'stage')
  mkdirSync(stage)
  const publish=async data=>{
    writeFileSync(join(stage,'render.jpg'),data)
    return deliver(root,stage,'EXPORT 2 '+target.expected_revision+' '+createHash('sha256').update(data).digest('hex'),target)
  }
  await assert.rejects(publish(original))
  const rendered=await sharp(original).withIccProfile('srgb').jpeg().toBuffer()
  assert.equal(exportReceipt(await publish(rendered),target).status,'EXPORTED')
})
