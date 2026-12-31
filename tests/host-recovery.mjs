// Manual beta check, only after --exercise in the same isolated Lightroom grant.
// Exit the source-built child precisely between JPEG publication and receipt.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join, resolve } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { probe,lab } from '../dist/bridge.js'
import { operationStatus } from '../dist/edits.js'
import { workspace,session } from '../dist/session.js'

const grant=session()
assert.equal(grant.catalog,join(lab,'test','ReadyPhoto-M0.lrcat'))
assert.equal(grant.path,join(lab,'test','a','sample.jpg'))
assert.ok(grant.write)
const out=fs.realpathSync(process.env.READYPHOTO_OUTPUT)
assert.ok(out.startsWith(lab+'/'))
const jpeg=join(out,'sample_Final.jpg')
const hash=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex')
const first=hash(jpeg)
if(process.argv[2]) {
  const args=JSON.parse(process.argv[2])
  assert.equal(args.export,true)
  assert.match(args.operation_id,/^[a-f0-9]{32}$/)
  const link=fs.linkSync
  fs.linkSync=(src,dest)=>{
    link(src,dest)
    if(dest===join(out,'batch-'+args.operation_id,'sample_Final.jpg')) process.kill(process.pid,'SIGKILL')
  }
  syncBuiltinESMExports()
  console.log(await probe(workspace,30000,args,grant))
  process.exit(1)
}
const read=()=>probe(workspace,4000,'selection',grant)
const work=await read()
assert.ok(work.workingCopy && work.virtualCopy)
const target={photo_id:work.photoId,expected_revision:work.revision}
const id=()=>randomBytes(16).toString('hex')
const args={...target,operation_id:id(),export:true}
const dir=join(out,'batch-'+args.operation_id)
const child=spawnSync(process.execPath,[resolve('tests/host-recovery.mjs'),JSON.stringify(args)],{stdio:'inherit',timeout:45000})
assert.equal(child.signal,'SIGKILL')
const published=hash(join(dir,'sample_Final.jpg'))
assert.equal(operationStatus(workspace,args.operation_id).status,'UNKNOWN')
assert.equal((await probe(workspace,30000,args,grant)).status,'UNKNOWN')
assert.equal(hash(jpeg),first)
assert.equal(hash(join(dir,'sample_Final.jpg')),published)
console.log('Publication survived. Same ID stayed UNKNOWN. Waiting for expiry.')
await delay(36000)
assert.equal((await read()).revision,work.revision)
const edit=()=>({...target,operation_id:id(),settings:{exposure:work.develop.exposure===0.4?0.5:0.4}})
const requests=[edit(),edit()]
const apply=a=>probe(workspace,4000,a,grant)
const results=await Promise.all(requests.map(apply))
assert.deepEqual(results.map(x=>x.status).sort(),['APPLIED','BUSY'])
assert.equal((await apply(requests[results.findIndex(x=>x.status==='BUSY')])).status,'STALE_REVISION')
assert.equal((await read()).revision,results.find(x=>x.status==='APPLIED').revision)
console.log('Recovered, one writer accepted, stale retry rejected.')
