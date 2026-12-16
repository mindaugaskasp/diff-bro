import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { type Step, isSupportedNode, stepEnv } from '../lib/hookSteps.ts'
import { packageBin } from '../lib/packageBin.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
// A script reaching src/ imports .ts files from a package.json with no "type".
const SCRIPT_FLAGS = ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON']

function entryOf(step: Step): string[] {
  if ('script' in step) return [...SCRIPT_FLAGS, step.script]
  return [packageBin(...step.bin)]
}

function failStep(hook: string, step: Step, status: number | null): never {
  const outcome = hook === 'pre-push' ? 'pushed' : 'committed'
  console.error(`\n  ${hook}: ${step.name} failed — nothing was ${outcome}.\n`)
  process.exit(status ?? 1)
}

export function runSteps(hook: string, steps: readonly Step[]): void {
  if (!isSupportedNode(process.versions.node)) {
    console.error(`\n  ${hook}: Node ${process.versions.node} is too old; 22.18+ is required.\n`)
    process.exit(1)
  }
  for (const step of steps) {
    const run = spawnSync(process.execPath, [...entryOf(step), ...step.args], {
      cwd: root,
      env: stepEnv(process.env),
      stdio: 'inherit'
    })
    if (run.status !== 0) failStep(hook, step, run.status)
  }
}
