// Manual M0 check. Run only after starting the lab probe in the isolated catalog.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { lab } from '../dist/bridge.js'

const count = Number(process.env.RP_STRESS ?? 1)
assert(Number.isSafeInteger(count) && count >= 1 && count <= 1000)
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const client = new Client({name:'readyphoto-host-check', version})
const times = []
const selection = process.argv[2] === 'selection'
let first
await client.connect(new StdioClientTransport({command:process.execPath,args:['dist/main.js']}))
try {
  assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), ['get_status','get_selection'])
  for (let i = 0; i < count; i++) {
    const start = performance.now()
    const result = await client.callTool({name:selection?'get_selection':'get_status', arguments:{}})
    const status = JSON.parse(result.content[0].text)
    if (selection) {
      assert.ok(['SINGLE','MULTIPLE','NO_SELECTION','OUTSIDE_LAB'].includes(status.status))
      first ??= status
      assert.deepEqual(status, first, 'selection changed during the check')
    } else assert.deepEqual(status, {
      status:'CONNECTED', host:'16.0.0', plugin:version, protocol:1,
      catalog:'M0_TEST', capabilities:['get_status','get_selection']
    })
    assert(!existsSync(join(lab, 'request')), 'request still present')
    times.push(Math.round(performance.now() - start))
  }
} finally {
  await client.close()
}
if (selection) console.log(first)
times.sort((a,b) => a-b)
console.log({count, medianMs:times[Math.floor(count / 2)], p95Ms:times[Math.ceil(0.95 * count) - 1], maxMs:times.at(-1)})
