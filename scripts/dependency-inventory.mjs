// Run from the repository root. Includes optional targets absent on this host.
import { readFileSync } from 'node:fs'

const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
console.log('lockPath\tversion\tlicense\tscope\toptional')
for (const path of Object.keys(packages).filter(Boolean).sort()) {
  const { version, license, dev, optional, integrity, resolved } = packages[path]
  if (!version || !license || !integrity || !resolved?.startsWith('https://registry.npmjs.org/')) {
    throw new Error(`Review lock entry: ${path}`)
  }
  console.log([path, version, license, dev ? 'dev' : 'runtime', Boolean(optional)].join('\t'))
}
