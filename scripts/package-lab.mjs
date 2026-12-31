// macOS arm64 build host. Local test artifacts only, only the user-domain product is for local installation.
import { NtExecutable, calculateCheckSumForPE } from 'pe-library'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync, mkdtempSync, lstatSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { version } from '../dist/bridge.js'

assert.equal(process.platform,'darwin')
assert.equal(process.arch,'arm64')
const dir=mkdtempSync(join(tmpdir(),'ReadyPhoto-'))
console.log(dir)
const runtime='v26.15.1'
const nodeDir='node-'+runtime+'-darwin-arm64'
const run=(cmd,args,cwd=dir)=>execFileSync(cmd,args,{cwd,stdio:'inherit'})
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
function download(file,dest,hash) {
  run('curl',['--proto','=https','-fsSL','--retry','2','https://nodejs.org/dist/'+runtime+'/'+file,'-o',dest])
  assert.equal(sha(join(dir,dest)),hash)
}
download(nodeDir+'.tar.gz','node.tgz','61736b6519adcc3142aba5a7cffe0763cd750f96b58a27ea4c95f109d9fe6515')
const macOnly=process.argv[2]==='--mac-only'
if(!macOnly) {
  download('win-x64/node.exe','node.exe','b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e')
  // A modified executable cannot retain the vendor's signature. Keep the verified input intact.
  const unsigned=NtExecutable.from(readFileSync(join(dir,'node.exe')),{ignoreCert:true}).generate()
  writeFileSync(join(dir,'unsigned.exe'),Buffer.from(unsigned))
}
run('tar',['-xzf','node.tgz',nodeDir+'/bin/node',nodeDir+'/LICENSE'])
const node=join(dir,nodeDir,'bin/node')
for(const file of ['package.json','package-lock.json']) copyFileSync(file,join(dir,file))
if(!macOnly) run('npm',['ci','--os=win32','--cpu=x64','--omit=dev','--ignore-scripts','--no-fund','--no-audit'])
const plugin='ReadyPhoto.lrplugin'
const plugins=['AI','Creative','Edits','Info','Init','Masks','Native','Preview','Probe','Project','Protocol','Revoke','Selection','Session','Shutdown','Start','StartAI',
  'StartBoth','StartEdits','StartExport','StartMasks','StartPreview','StartProject','StartRead','StartWork','Stop'].map(name=>name+'.lua')
assert.deepEqual(readdirSync('plugin/'+plugin).sort(),plugins)
const info=readFileSync('plugin/'+plugin+'/Info.lua','utf8')
const numbers=info.match(/VERSION = { major = (\d+), minor = (\d+), revision = (\d+), build = (\d+) }/)
assert.equal(numbers?.slice(1,4).join('.'),version.split('-')[0])
const buildNumber=Number(numbers?.[4])
assert.ok(Number.isInteger(buildNumber) && buildNumber>0 && buildNumber<=65535)
assert.equal(JSON.parse(readFileSync('package.json')).version,version)
assert.ok(readFileSync('plugin/'+plugin+'/Protocol.lua','utf8').includes('"'+version+'"'))

for(const win of macOnly?[false]:[false,true]) {
  const target=win?'win32-x64':'darwin-arm64'
  const root=join(dir,target)
  const exe=win?'readyphoto.exe':'readyphoto'
  mkdirSync(join(root,plugin),{recursive:true})
  const stage=(file,dest)=>{
    assert.ok(lstatSync(file).isFile())
    copyFileSync(file,join(root,dest))
  }
  for(const file of plugins) stage('plugin/'+plugin+'/'+file,plugin+'/'+file)
  stage(join(dir,nodeDir,'LICENSE'),'Node-LICENSE.txt')
  if(!win){
    const notices=['ReadyPhoto — MIT',readFileSync('LICENSE','utf8'),'Node.js license and notices are in Node-LICENSE.txt.']
    const lock=JSON.parse(readFileSync('package-lock.json','utf8'))
    for(const [path,entry] of Object.entries(lock.packages)){
      if(!path || entry.dev || (entry.os && !entry.os.includes('darwin')) || (entry.cpu && !entry.cpu.includes('arm64'))) continue
      if(entry.optional && !lstatSync(path,{throwIfNoEntry:false})) continue
      const pkg=JSON.parse(readFileSync(join(path,'package.json'),'utf8'))
      assert.equal(pkg.version,entry.version)
      notices.push(pkg.name+' '+pkg.version+' — '+pkg.license)
      const files=readdirSync(path).filter(name=>/^(license|copying|notice)(\.|$)/i.test(name))
      if(pkg.name==='@img/sharp-libvips-darwin-arm64'){
        notices.push('https://github.com/lovell/sharp-libvips',readFileSync(join(path,'versions.json'),'utf8'),
          'Local build only. Component licenses and corresponding source review pending.')
      }else assert.ok(files.length,'Missing license for '+pkg.name)
      for(const file of files) notices.push(readFileSync(join(path,file),'utf8'))
    }
    writeFileSync(join(root,'Notices.txt'),notices.join('\n\n'))
  }
  const native='sharp-'+target
  const img=resolve(win?dir:'.','node_modules/@img')
  const libs=[]
  for(const pkg of win?[native]:[native,'sharp-libvips-'+target]) {
    const lib=join(img,pkg,'lib')
    const dest=win?'lib':pkg+'/lib'
    mkdirSync(join(root,dest),{recursive:true})
    for(const file of readdirSync(lib).filter(f=>/^[\w.-]+\.(node|dll|dylib)$/.test(f))) {
      stage(join(lib,file),dest+'/'+file)
      libs.push(dest+'/'+file)
    }
  }
  assert.equal(libs.filter(f=>f.endsWith('.node')).length,1)
  assert.equal(libs.filter(f=>f.endsWith(win?'.dll':'.dylib')).length,win?2:1)
  const binding=libs.find(f=>f.endsWith('.node'))
  // Keep native libraries beside the SEA. Resolve only the selected binding by absolute path.
  await build({
    entryPoints:['dist/main.js'],platform:'node',target:'node26',format:'cjs',bundle:true,
    outfile:join(dir,'main.cjs'),alias:{sharp:resolve('node_modules/sharp/dist/index.cjs')},
    plugins:[{name:'native',setup(b){
      b.onResolve({filter:/^\.\/sharp\.cjs$/},({path,resolveDir})=>{
        if (resolveDir===resolve('node_modules/sharp/dist')) return {path,namespace:'binding'}
      })
      b.onLoad({filter:/.*/,namespace:'binding'},()=>({contents:
        `const p=require('node:path'); module.exports=require('node:module').createRequire(process.execPath)(
          p.join(p.dirname(process.execPath),${JSON.stringify(binding)}))`}))
    }}]
  })
  writeFileSync(join(dir,'sea.json'),JSON.stringify({
    main:'main.cjs',output:target+'/'+exe,executable:win?'unsigned.exe':node,
    useSnapshot:false,useCodeCache:false,execArgvExtension:'none',disableExperimentalSEAWarning:true
  }))
  assert.ok(readFileSync(join(dir,'main.cjs')).includes(binding))
  run(node,['--build-sea','sea.json'])
  if (!win) {
    run("swiftc",["-O","-target","arm64-apple-macos13.0",resolve("scripts/minimize.swift"),"-o",join(root,"minimize")])
    run("swiftc",["-O","-target","arm64-apple-macos13.0",resolve("scripts/photo-analysis.swift"),"-o",join(root,"photo-analysis")])
    run('codesign',['--force','--sign','-',join(root,exe)])
    run('bash',[resolve('scripts/user-pkg.sh'),dir,'0.9.'+buildNumber])
    continue
  }
  const file=join(root,exe)
  const pe=readFileSync(file)
  assert.ok(pe.includes(readFileSync(join(dir,'main.cjs'))))
  assert.equal(pe.byteLength,pe.buffer.byteLength)
  calculateCheckSumForPE(pe.buffer,true)
  writeFileSync(file,pe)
  let count=0
  const group=(folder,files)=>files.map(file=>{
    const id=++count
    return `<Component Id="C${id}" Guid="*" Win64="yes"><File Id="F${id}" Name="${file}"
      Source="${target}/${folder}${file}" KeyPath="yes"/></Component>`
  }).join('\n')
  const tree=group('',[exe,'Node-LICENSE.txt'])+
    '<Directory Id="Lib" Name="lib">'+group('lib/',libs.map(f=>f.slice(4)))+'</Directory>'+
    '<Directory Id="Plugin" Name="'+plugin+'">'+group(plugin+'/',plugins)+'</Directory>'
  writeFileSync(join(dir,'lab.wxs'),`<Wix xmlns="http://schemas.microsoft.com/wix/2006/wi">
    <Product Id="*" Name="ReadyPhoto Lab" Language="1033" Version="0.9.${buildNumber}" Manufacturer="ReadyPhoto"
      UpgradeCode="72EB847E-1061-44AE-B8B3-B196E29B6056">
      <Package InstallerVersion="500" Compressed="yes" InstallScope="perMachine"/>
      <Media Id="1" Cabinet="payload.cab" EmbedCab="yes"/>
      <Directory Id="TARGETDIR" Name="SourceDir"><Directory Id="ProgramFiles64Folder">
        <Directory Id="INSTALLDIR" Name="ReadyPhotoLab">${tree}</Directory>
      </Directory></Directory>
      <Feature Id="Main" Title="ReadyPhoto Lab" Level="1">
        ${Array.from({length:count},(_,i)=>'<ComponentRef Id="C'+(i+1)+'"/>').join('')}
      </Feature>
    </Product></Wix>`)
  run('wixl',['-a','x64','-o','ReadyPhoto.msi','lab.wxs'])
}
