import test from 'node:test'
import assert from 'node:assert/strict'
import {realpathSync,mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {authorize} from '../dist/trust.js'
import {queue,tones} from '../dist/queue.js'

function setup(t){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'queue-')))
  t.after(()=>rmSync(root,{force:true,recursive:true}))
  const dir=join(root,'photos'),catalog=join(root,'test.lrcat')
  mkdirSync(dir)
  writeFileSync(catalog,'test')
  authorize(root,dir,catalog)
  const paths=Array.from({length:35},(_,i)=>join(dir,i+'.jpg'))
  for(const path of [...paths,join(dir,'old_Final.jpg')]) writeFileSync(path,'bad jpeg')
  return {root,dir,paths,run:task=>queue(root,dir,task)}
}
test('automatic queue rejects duplicates and output files, requires persistent trust',t=>{
  const {root,paths,dir,run}=setup(t)
  for(const list of [[paths[0],paths[0]],[join(dir,'old_Final.jpg')],['/elsewhere.jpg']])
    assert.equal(run({action:'start',paths:list}).status,'INVALID_PROJECT_PATH')
  rmSync(join(root,'trusted-project'))
  assert.equal(run({action:'start',all:true}).status,'TRUST_REQUIRED')
})
test('preview-based corrections preserve bright snow and adapt to dark frames',()=>{
  const base={exposure:0,contrast:0,highlights:0,shadows:0,whites:0,blacks:0}
  const dark=tones(base,{p05:0,p50:30,p95:80})
  const snow=tones(base,{p05:90,p50:215,p95:255})
  assert.ok(dark.exposure>0 && dark.shadows>0)
  assert.ok(snow.exposure<=0 && snow.highlights<0)
})

test('unbounded manifest, paging, exclusive worker and safe retry of damaged inputs',async t=>{
  const {run}=setup(t)
  const {job}=run({action:'start',all:true})
  assert.ok(job)
  assert.equal(run({action:'start',all:true}).status,'JOB_BUSY')
  assert.equal(run({action:'status',job,offset:32}).items.length,3)
  assert.equal(run({action:'pause',job}).state,'paused')
  await new Promise(r=>setTimeout(r,25))
  assert.equal(run({action:'resume',job}).status,'JOB_STARTED')
  for(const action of ['resume','retry']){
    if(action==='retry') assert.equal(run({action,job}).status,'JOB_STARTED')
    for(let n=0;n<200 && run({action:'status'}).state==='running';n++) await new Promise(r=>setTimeout(r,10))
    const report=run({action:'status'})
    assert.equal(report.state,'attention')
    assert.equal(report.total,35)
    assert.equal(report.counts.failed,35)
  }
  assert.equal(run({action:'cancel',job}).state,'cancelled')
  assert.equal(run({action:'resume',job}).status,'JOB_CLOSED')
})

test('dead worker recovery never replays uncertain writes or an unverified delivery',async t=>{
  const {run,root}=setup(t)
  const {job}=run({action:'start',all:true})
  run({action:'pause',job})
  await new Promise(r=>setTimeout(r,30))
  const {DatabaseSync}=await import('node:sqlite')
  const {readdirSync}=await import('node:fs')
  const db=new DatabaseSync(join(root,readdirSync(root).find(name=>name.endsWith('.sqlite'))))
  db.exec(`UPDATE jobs SET pid=2147483647,state='running';
    UPDATE items SET state='editing',op='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' WHERE n=1;
    UPDATE items SET state='exporting',op='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' WHERE n=2;
    UPDATE items SET state='done',op='cccccccccccccccccccccccccccccccc' WHERE n=3;`)
  db.close()
  assert.equal(run({action:'status'}).state,'interrupted')
  assert.equal(run({action:'resume',job}).status,'JOB_STARTED')
  for(let n=0;n<200 && run({action:'status'}).state==='running';n++) await new Promise(r=>setTimeout(r,10))
  const report=run({action:'status'})
  assert.deepEqual(report.counts,{review:3,failed:32})
  assert.ok(report.items.slice(0,3).every(i=>i.error==='CHECK_RECEIPT'))
})

test('a replaced trust grant cannot resume an old manifest',async t=>{
  const {root,dir,run}=setup(t)
  const {job}=run({action:'start',all:true})
  run({action:'pause',job})
  await new Promise(r=>setTimeout(r,20))
  rmSync(join(root,'trusted-project'))
  authorize(root,dir,join(root,'test.lrcat'))
  assert.equal(run({action:'status'}).status,'NO_JOB')
  assert.equal(run({action:'resume',job}).status,'JOB_MISMATCH')
})

test('professional jobs require image mode and refuse a different profile on resume',async t=>{
  const {root,dir,paths,run}=setup(t)
  const {trust}=await import('../dist/trust.js')
  const start={action:'start',professional:true,paths}
  assert.equal(run(start).status,'IMAGE_MODE_REQUIRED')
  const {job}=queue(root,dir,{action:"start",paths},true)
  assert.equal(run({action:'status'}).professional,true)
  run({action:'pause',job})
  await new Promise(r=>setTimeout(r,30))
  assert.equal(run({action:'resume',job}).status,'IMAGE_MODE_REQUIRED')
  writeFileSync(join(root,'style-'+trust(root,dir)+'.json'),JSON.stringify([{name:'changed',guide:'test',values:{Texture:6}}]),{mode:0o600})
  assert.equal(queue(root,dir,{action:'resume',job},true).status,'STYLE_CHANGED')
})
