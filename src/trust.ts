import { randomBytes,createHash } from 'node:crypto'
import { lstatSync,realpathSync,readFileSync,writeFileSync } from 'node:fs'
import { isAbsolute,join,resolve } from 'node:path'

function identity(path:string,directory:boolean) {
  if(!isAbsolute(path)||resolve(path)!==path||path==='/'||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(path)||
    realpathSync.native(path).normalize()!==path.normalize()) throw Error()
  const s=lstatSync(path,{bigint:true})
  if(directory?!s.isDirectory():(!s.isFile()||s.nlink!==1n||!path.endsWith('.lrcat'))) throw Error()
  return [path,s.dev,s.ino,s.birthtimeNs].join('\n')
}

// Local setup only. No MCP tool may issue or replace this grant.
export function authorize(root:string,project:string,catalog:string) {
  const text=[identity(project,true),identity(catalog,false),randomBytes(32).toString('hex')].join('\n')
  writeFileSync(join(root,'trusted-project'),text,{flag:'wx',mode:0o600,flush:true})
}

export function trust(root:string,project:string,catalog?:string) {
  const file=join(root,'trusted-project')
  const s=lstatSync(file,{throwIfNoEntry:false})
  if(!s) return
  if(!s.isFile()||s.nlink!==1||s.size>8192||s.uid!==process.getuid!()||(s.mode&0o077)) throw Error()
  const text=readFileSync(file,'utf8')
  const fields=text.split('\n')
  if(fields.length!==9||!/^[a-f0-9]{64}$/.test(fields[8])||
    text!==[identity(project,true),identity(catalog??fields[4],false),fields[8]].join('\n')) throw Error()
  return createHash('sha256').update(text).digest('hex')
}
