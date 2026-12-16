// Windows CI: proves the packaged exe, launched as Claude Desktop does, reads and answers over stdio.
// Usage: node scripts/mcpSmoke.ts <executable> [<app dir>]
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { z } from '../src/Shared/Kernel/z.ts'
import { electronEnv } from './lib/electronEnv.ts'

const ReplySchema = z.looseObject({
  id: z.number().optional(),
  result: z.looseObject({ serverInfo: z.looseObject({ name: z.string() }).optional() }).optional(),
  error: z.looseObject({ code: z.number() }).optional()
})
type Reply = z.infer<typeof ReplySchema>

const ANSWER_MS = 60_000
const [exe = '', appDir] = process.argv.slice(2)
const profile = mkdtempSync(join(tmpdir(), 'diffbro-mcp-smoke-'))
const env = electronEnv({})

const args = [...(appDir === undefined ? [] : [appDir]), `--user-data-dir=${profile}`, 'mcp']
const child = spawn(exe, args, { env, stdio: ['pipe', 'pipe', 'inherit'] })
const answers = new Map<number, (reply: Reply) => void>()
const noise: string[] = []

function hearLine(line: string): void {
  // Electron on Windows writes one blank line at startup, which MCP clients skip.
  if (!line.trim()) return
  try {
    const reply = ReplySchema.parse(JSON.parse(line))
    if (reply.id !== undefined) answers.get(reply.id)?.(reply)
  } catch {
    noise.push(JSON.stringify(line))
  }
}
createInterface({ input: child.stdout }).on('line', hearLine)

const request = (id: number, method: string, params?: object): Promise<Reply> =>
  new Promise((resolve) => {
    answers.set(id, resolve)
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
  })

function fail(why: string): never {
  console.error(`mcp smoke: ${why}`)
  child.kill()
  process.exit(1)
}

const timer = setTimeout(() => {
  fail(`no answer within 60 s; stdout held: ${noise.join(', ')}`)
}, ANSWER_MS)
const init = await request(1, 'initialize', { protocolVersion: '2025-06-18' })
if (init.result?.serverInfo?.name !== 'diffbro') fail(`initialize: ${JSON.stringify(init)}`)
const tools = await request(2, 'tools/list')
if (tools.error?.code !== -32001) fail(`tools/list while off: ${JSON.stringify(tools)}`)

child.stdin.end()
const code = await new Promise<number | null>((resolve) => child.on('exit', resolve))
clearTimeout(timer)
rmSync(profile, { recursive: true, force: true })
if (code !== 0) fail(`exited ${String(code)} after stdin closed`)
if (noise.length > 0) fail(`non-protocol output on stdout: ${noise.join(', ')}`)
console.log('mcp smoke: initialize answered, refused while off, exited on EOF')
