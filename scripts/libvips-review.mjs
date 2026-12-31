// Prepare review evidence outside Git. Never run downloaded build scripts.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const root=process.argv[2]
assert.ok(root,'Pass a new private output directory')
const pkg='node_modules/@img/sharp-libvips-darwin-arm64'
assert.equal(JSON.parse(readFileSync(pkg+'/package.json')).version,'1.3.5')
const manifest=readFileSync(new URL('./libvips-sources.txt',import.meta.url),'utf8')
const entries=manifest.trim().split('\n').map(line=>line.split(' '))
assert.equal(entries.length,35)
mkdirSync(root,{mode:0o700})
const archive=(file,...args)=>execFileSync('tar',['-xOf',join(root,file),...args],{encoding:'utf8'})
for(const [sha,name,url] of entries){
  assert.match(name,/^[a-zA-Z0-9][a-zA-Z0-9._-]+$/)
  const file=join(root,name)
  if(process.argv[3]) copyFileSync(join(process.argv[3],name),file)
  else execFileSync('curl',['--proto','=https','-fsSL','--max-time','120','--retry','2','-o',file,url])
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),sha,name)
  if(name.includes('.tar.')){
    const files=execFileSync('tar',['tf',file],{encoding:'utf8',maxBuffer:16*1024*1024})
    const notices=files.split('\n').filter(s=>/^[^/]+\/(license|copying|copyright|notice|patents)([.-][^/]*)?$/i.test(s))
    if(name==='vips-vips-8.18.8.tar.xz') notices.push('vips-8.18.8/libvips/foreign/libnsgif/COPYING')
    if(notices.length) writeFileSync(file+'.notices',notices.map(s=>s+'\n'+archive(name,s)).join('\n'))
    else console.warn('Review nested license files:',name)
  }
}
const recipe=file=>archive('recipe.tgz','lovell-sharp-libvips-d4e81b9/'+file)
const versions=JSON.parse(readFileSync(pkg+'/versions.json'))
const expected=Object.fromEntries(recipe('versions.properties').trim().split('\n').map(line=>{
  const [key,value]=line.slice(8).split('=')
  return [key.toLowerCase().replaceAll('_','-'),value]
}))
assert.deepEqual(versions,expected)
writeFileSync(join(root,'THIRD-PARTY-NOTICES.md'),recipe('THIRD-PARTY-NOTICES.md'))
writeFileSync(join(root,'sources.txt'),manifest)
console.log('Verified pinned inputs for',Object.keys(versions).length,'components. Transitive sources and notices require review.')
