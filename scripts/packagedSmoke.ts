// Launches the packaged build, which e2e never does: catches left-out files, missing handlers, startup errors.
// Usage: node scripts/packagedSmoke.ts <dist dir | executable>
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { electronEnv } from './lib/electronEnv.ts'
import {
  type SmokeReport,
  SmokeReportSchema,
  packagedExecutable,
  preloadChannels,
  smokeVerdict
} from './lib/packagedSmoke.ts'

const TIMEOUT_MS = 90_000
const REPORT_PREFIX = '{"smoke"'

function executableOf(target: string): string {
  if (!statSync(target).isDirectory()) return target
  const found = packagedExecutable(readdirSync(target))
  if (found === null) throw new Error(`no unpacked build in ${target}`)
  return join(target, found)
}

function logsIn(dir: string): string {
  try {
    return readdirSync(dir)
      .map((file) => readFileSync(join(dir, file), 'utf8'))
      .join('\n')
  } catch {
    return ''
  }
}

function lastReport(out: string): SmokeReport | null {
  const line = out.split('\n').findLast((candidate) => candidate.startsWith(REPORT_PREFIX))
  return line === undefined ? null : SmokeReportSchema.parse(JSON.parse(line))
}

const target = process.argv[2]
if (target === undefined)
  throw new Error('usage: node scripts/packagedSmoke.ts <dist dir | executable>')
const exe = executableOf(target)

// The bundle the package carries: every channel its preload can invoke.
const preloadBundle = join(import.meta.dirname, '..', 'build', 'preload', 'index.js')
const expected = preloadChannels([readFileSync(preloadBundle, 'utf8')])
const profile = mkdtempSync(join(tmpdir(), 'diffbro-smoke-'))
const env = electronEnv({ DIFFBRO_SMOKE: '1' })
const args = [
  `--user-data-dir=${profile}`,
  ...(process.platform === 'linux' ? ['--no-sandbox'] : [])
]
const since = Date.now() - 1000

const child = spawn(exe, args, { env, stdio: ['ignore', 'pipe', 'inherit'] })
let out = ''
child.stdout.on('data', (chunk: Buffer) => {
  out += chunk.toString()
})
const timer = setTimeout(() => child.kill(), TIMEOUT_MS)

child.on('exit', () => {
  clearTimeout(timer)
  const report = lastReport(out)
  const logText = report?.logDir === undefined ? '' : logsIn(report.logDir)
  const problems = smokeVerdict({ report, expected, logText, since })
  rmSync(profile, { recursive: true, force: true })
  if (problems.length > 0) {
    console.error(`packaged smoke FAILED:\n  ${problems.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`packaged smoke ok: ${String(expected.length)} channels handled, nothing logged`)
})
