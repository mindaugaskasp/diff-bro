// Release gate: waits for CI on the tagged commit, then prints verified=true only if every job passed.
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { z } from '../src/Shared/Kernel/z.ts'
import { type ReleaseVerdict, releaseVerdict } from './lib/releaseVerified.ts'

const WAIT_MS = 25 * 60 * 1000
const POLL_MS = 30 * 1000
const repo = process.env['GITHUB_REPOSITORY'] ?? ''
const sha = process.env['GITHUB_SHA'] ?? ''

const RunsSchema = z.object({ workflow_runs: z.array(z.object({ status: z.string() })) })
const CheckRunsSchema = z.object({
  check_runs: z.array(z.object({ name: z.string(), conclusion: z.string().nullable() }))
})
type WorkflowRun = z.infer<typeof RunsSchema>['workflow_runs'][number]

const api = (path: string): unknown =>
  JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }))

async function finishedCiRuns(): Promise<WorkflowRun[] | undefined> {
  const deadline = Date.now() + WAIT_MS
  while (Date.now() < deadline) {
    const runs = RunsSchema.parse(
      api(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}`)
    ).workflow_runs
    if (runs.length === 0) return undefined
    if (runs.every((run) => run.status === 'completed')) return runs
    await sleep(POLL_MS)
  }
  return undefined
}

async function verdictOfCi(): Promise<ReleaseVerdict> {
  try {
    const runs = await finishedCiRuns()
    if (!runs) return { isVerified: false, why: 'no finished CI run on this commit' }
    const checks = CheckRunsSchema.parse(
      api(`repos/${repo}/commits/${sha}/check-runs?per_page=100`)
    )
    return releaseVerdict(checks.check_runs)
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : String(failure)
    return { isVerified: false, why: `could not read CI: ${reason}` }
  }
}

const verdict = await verdictOfCi()
console.log(`${verdict.isVerified ? 'reusing' : 'retesting'}: ${verdict.why}`)
const output = process.env['GITHUB_OUTPUT']
if (output !== undefined) appendFileSync(output, `verified=${String(verdict.isVerified)}\n`)
