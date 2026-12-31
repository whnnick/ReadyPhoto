import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { readPreview, previewInput } from '../dist/preview.js'

test('only the signed, bounded JPEG for the pinned target becomes an oriented metadata-free image',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'rp-test-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const target={photo_id:'1',expected_revision:'a'.repeat(64)}
  assert.equal(previewInput.safeParse({...target,path:'x'}).success,false)
  const path=join(folder,'sample.jpg')
  const rgb=width=>sharp({create:{width,height:4,channels:3,background:'red'}})
  const jpeg=await rgb(8).withMetadata({orientation:6}).jpeg().toBuffer()
  const sign=data=>'PREVIEW 1 '+target.expected_revision+' '+createHash('sha256').update(data).digest('hex')
  const read=payload=>readPreview(folder,payload,target)
  writeFileSync(path,jpeg)
  const {image,width,height}=await read(sign(jpeg))
  assert.deepEqual([width,height],[4,8])
  const meta=await sharp(image).metadata()
  assert.equal(meta.format,'png')
  assert.equal(meta.exif,undefined)
  await assert.rejects(read(sign(jpeg).replace(' 1 ',' 2 ')))
  await assert.rejects(read(sign(jpeg).replace(' a',' b')))
  await assert.rejects(read(sign(Buffer.alloc(0))))
  for (const data of [jpeg.subarray(0,50),await rgb(4).png().toBuffer(),await rgb(1025).jpeg().toBuffer()]) {
    writeFileSync(path,data)
    await assert.rejects(read(sign(data)))
  }
})
