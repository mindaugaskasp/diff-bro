import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { isSupportedNode } from '../lib/hookSteps.mjs'
import { packageBin } from '../lib/packageBin.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))

/**
 * Runs each step in order and stops at the first that fails.
 * @param {string} hook
 * @param {{ name: string, bin?: string[], script?: string, args: string[] }[]} steps
 */
export function runSteps(hook, steps) {
  if (!isSupportedNode(process.versions.node)) {
    console.error(`\n  ${hook}: Node ${process.versions.node} is too old; 22.18+ is required.\n`)
    process.exit(1)
  }
  for (const step of steps) {
    const entry = step.script ?? packageBin(...step.bin)
    const run = spawnSync(process.execPath, [entry, ...step.args], { cwd: root, stdio: 'inherit' })
    if (run.status !== 0) {
      console.error(
        `\n  ${hook}: ${step.name} failed — nothing was ${hook === 'pre-push' ? 'pushed' : 'committed'}.\n`
      )
      process.exit(run.status ?? 1)
    }
  }
}
