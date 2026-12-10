import { execFileSync } from 'node:child_process'
import { preCommitSteps } from '../lib/hookSteps.mjs'
import { runSteps } from './runSteps.mjs'

const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
  .toString()
  .split('\0')
  .filter(Boolean)

runSteps('pre-commit', preCommitSteps(staged))
