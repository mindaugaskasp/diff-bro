// Release gate: waits for CI on the tagged commit, then prints verified=true only if every job passed.
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import {
  type ReleaseVerdict,
  checkRunsOf,
  releaseVerdict,
  runStatuses
} from './lib/releaseVerified.ts'

const WAIT_MS = 25 * 60 * 1000
const POLL_MS = 30 * 1000
const repo = process.env['GITHUB_REPOSITORY'] ?? ''
const sha = process.env['GITHUB_SHA'] ?? ''

const api = (path: string): unknown =>
  JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }))

async function hasFinishedCi(): Promise<boolean> {
  const deadline = Date.now() + WAIT_MS
  while (Date.now() < deadline) {
    const statuses = runStatuses(api(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}`))
    if (statuses.length === 0) return false
    if (statuses.every((status) => status === 'completed')) return true
    await sleep(POLL_MS)
  }
  return false
}

async function verdictOfCi(): Promise<ReleaseVerdict> {
  try {
    if (!(await hasFinishedCi()))
      return { isVerified: false, why: 'no finished CI run on this commit' }
    return releaseVerdict(checkRunsOf(api(`repos/${repo}/commits/${sha}/check-runs?per_page=100`)))
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : String(failure)
    return { isVerified: false, why: `could not read CI: ${reason}` }
  }
}

const verdict = await verdictOfCi()
console.log(`${verdict.isVerified ? 'reusing' : 'retesting'}: ${verdict.why}`)
const output = process.env['GITHUB_OUTPUT']
if (output !== undefined) appendFileSync(output, `verified=${String(verdict.isVerified)}\n`)
