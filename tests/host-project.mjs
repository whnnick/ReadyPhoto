// Manual acceptance only. Stage preferences and a disposable Proof catalog before launch.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {homedir} from 'node:os'
import {randomBytes} from 'node:crypto'
import {existsSync, readFileSync, realpathSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {lab,version} from '../dist/bridge.js'
import {session,digest} from '../dist/session.js'
const root=join(lab,'accept.B5')
const project=join(root,'project'),path=join(project,'ski.jpg')
const catalog=join(root,'catalog','Proof.lrcat')
assert.equal(realpathSync(process.env.READYPHOTO_PROJECT),project)
assert.equal(realpathSync(path),path)
assert.equal(realpathSync(catalog),catalog)
const client=new Client({name:'project-check',version})
const pin=p=>({photo_id:p.photoId,expected_revision:p.revision})
const op=p=>({...pin(p),operation_id:randomBytes(16).toString('hex')})
const action=process.argv[2]
assert.ok(['cold','warm','edit','minimized','verify'].includes(action))
async function call(name,args={},expected='SINGLE') {
  const r=await client.callTool({name,arguments:args})
  const d=JSON.parse(r.content[0].text)
  console.log(Date.now(),name,d.status,d.photoId??'',d.launchRequested??'')
  assert.equal(d.status,expected)
  if(name==='render_preview') {
    const data=Buffer.from(r.content[1].data,'base64')
    assert.equal((await sharp(data).metadata()).format,'png')
    return digest(data)
  }
  return d
}
try {
  await client.connect(new StdioClientTransport({command:process.env.READYPHOTO_BINARY,args:['--session-images'],env:{READYPHOTO_PROJECT:project}}))
  assert.equal(client.getServerVersion().version,version)
  if(action==='cold'||action==='warm') {
    assert.equal(process.platform,'darwin')
    assert.equal(execFileSync('/usr/bin/defaults',['read','com.adobe.LightroomClassicCC7','libraryToLoad20'],{encoding:'utf8'}).trim(),catalog)
    const prefs=join(homedir(),'Library/Application Support/Adobe/Lightroom/Preferences','Lightroom Classic CC 7 Startup Preferences.agprefs')
    assert.equal(readFileSync(prefs,'utf8').split(catalog).length,3)
    assert.equal(existsSync(catalog+'.lock'),action==='warm')
    const result=await call('open_project_photo',{path},'CONFIRM_IN_LIGHTROOM')
    assert.equal(result.launchRequested,action==='cold')
  } else {
    const grant=session()
    assert.equal(grant.catalog,catalog)
    assert.equal(grant.path,path)
    assert.equal(grant.project,project)
    assert.ok(grant.write && existsSync(catalog+'.lock'))
    await call('get_status',{},'CONNECTED')
    const source=await call('get_selected_photos')
    assert.ok(source.projectPhoto && !source.virtualCopy && !source.workingCopy)
    const original=join(root,'master.json')
    if(action==='edit'||action==='minimized') {
      const previous=action==='minimized'?readFileSync(join(project,'ski_Final.jpg')):null
      if(!previous) writeFileSync(original,JSON.stringify(source),{flag:'wx'})
      const copy=await call('create_virtual_copy',op(source),'CREATED')
      assert.equal(copy.sourcePhotoId,source.photoId)
      const before=await call('render_preview',pin(copy),'RENDERED')
      const settings={exposure:0.3,highlights:-20,shadows:12}
      const updated=await call('apply_develop_settings',{...op(copy),settings},'APPLIED')
      const check=await call('get_develop_settings',pin(updated))
      assert.deepEqual(check.develop,{...copy.develop,...settings})
      assert.notEqual(await call('render_preview',pin(updated),'RENDERED'),before)
      const first=await call('export_photos',op(updated),'EXPORTED')
      if(previous) {
        assert.match(first.relativePath,/^batch-[a-f0-9]+\/ski_Final.jpg$/)
        assert.deepEqual(readFileSync(join(project,'ski_Final.jpg')),previous)
      } else assert.equal(first.relativePath,'ski_Final.jpg')
      const bytes=readFileSync(join(project,first.relativePath))
      assert.equal(digest(bytes),first.sha256)
      const meta=await sharp(bytes).metadata()
      assert.equal(meta.width,source.width)
      assert.equal(meta.height,source.height)
      const second=await call('export_photos',op(updated),'EXPORTED')
      assert.match(second.relativePath,/^batch-[a-f0-9]+\/ski_Final.jpg$/)
      assert.equal(digest(readFileSync(join(project,second.relativePath))),second.sha256)
      assert.deepEqual(readFileSync(join(project,first.relativePath)),bytes)
      console.log('verified',meta.width,meta.height)
    } else {
      const old=JSON.parse(readFileSync(original))
      assert.equal(source.photoId,old.photoId)
      assert.deepEqual(source.develop,old.develop)
    }
    assert.equal(digest(readFileSync(path)),grant.hash)
  }
} finally {await client.close()}
