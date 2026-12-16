import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STAMP_PATH, isStampCovering, pushedCommits } from '../lib/checkStamp.ts'
import { PRE_PUSH_STEPS } from '../lib/hookSteps.ts'
import { runSteps } from './runSteps.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const stampFile = join(root, STAMP_PATH)
const stamp = existsSync(stampFile) ? readFileSync(stampFile, 'utf8').trim() : null
const stdin = process.stdin.isTTY ? '' : readFileSync(0, 'utf8')
const trees = pushedCommits(stdin).map((commit) =>
  execFileSync('git', ['rev-parse', `${commit}^{tree}`], { cwd: root })
    .toString()
    .trim()
)

if (isStampCovering(stamp, trees)) {
  console.log('\n  pre-push: `npm run check` already passed on this tree; its steps are skipped.\n')
} else {
  runSteps('pre-push', PRE_PUSH_STEPS)
}
