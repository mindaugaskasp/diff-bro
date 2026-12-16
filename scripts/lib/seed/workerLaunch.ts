import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { electronEnv } from '../electronEnv.ts'
import { type SeedPayload, type SeedReport, SeedReportSchema } from './workerContract.ts'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const MAIN = join(ROOT, 'build', 'main', 'index.js')

function workerArgs(payloadPath: string, reportPath: string): string[] {
  const sandbox = process.env['SEED_USER_DATA']
  return [
    join(ROOT, 'scripts', 'seedWorker.ts'),
    ...(sandbox ? [`--user-data-dir=${sandbox}`] : []),
    payloadPath,
    reportPath
  ]
}

function reportIn(reportPath: string): SeedReport {
  try {
    return SeedReportSchema.parse(JSON.parse(readFileSync(reportPath, 'utf-8')))
  } catch {
    throw new Error('could not start Diff Bro — is it already running? Quit it and try again.')
  }
}

export function runWorker(payload: SeedPayload): SeedReport {
  if (!existsSync(MAIN))
    throw new Error(`build/ is missing — run "npm run build" first (looked for ${MAIN}).`)
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-seed-'))
  const payloadPath = join(dir, 'payload.json')
  const reportPath = join(dir, 'result.json')
  writeFileSync(payloadPath, JSON.stringify(payload))
  const electronBin = join(ROOT, 'node_modules', '.bin', 'electron')
  try {
    execFileSync(electronBin, workerArgs(payloadPath, reportPath), {
      cwd: ROOT,
      env: electronEnv({}),
      stdio: 'ignore'
    })
  } catch {
    // The worker reports its own failures through the report file.
  }
  try {
    return reportIn(reportPath)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
