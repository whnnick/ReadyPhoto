// Verify actual JPEG gain maps separately from Core Image pixel checks.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { hasGainMap } from '../dist/range.js'

const root=join(homedir(),'.readyphoto-m0')
const output=join(root,'range-check')
const report=readFileSync(join(output,'result.txt'),'utf8')
assert.match(report,/mode 1 exposure 0\n.*\n.*\n.*\nmode 1 exposure -1\nafter rendered\npreview rendered\ndone\n$/)
for(const name of ['hdr','sdr','full','fallback','before','after','preview']) {
  const path=['hdr','sdr'].includes(name)?join(root,'test','range',name+'.jpg'):join(output,name,'hdr.jpg')
  const data=readFileSync(path)
  const input=sharp(data,{limitInputPixels:1200*800,failOn:'warning'})
  const meta=await input.metadata()
  assert.equal(meta.format,'jpeg')
  const hdr=['hdr','full','before','after'].includes(name)
  assert.equal(hasGainMap(data,meta),hdr)
  assert.equal(!!meta.gainMap?.image?.length,hdr)
  await input.raw().toBuffer()
  console.log(name,meta.width,meta.height,meta.gainMap?.image?.length??0)
}
