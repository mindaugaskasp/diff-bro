// The last step of `npm run check`: stamp the tree it passed on, for pre-push.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STAMP_PATH } from './lib/checkStamp.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const scratch = mkdtempSync(join(tmpdir(), 'diffbro-stamp-'))
// A throwaway index, so the stamp is the working tree as checked, untracked files included.
const env = { ...process.env, GIT_INDEX_FILE: join(scratch, 'index') }
const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: root, env, stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim()

try {
  git('read-tree', 'HEAD')
  git('add', '-A')
  const tree = git('write-tree')
  mkdirSync(dirname(join(root, STAMP_PATH)), { recursive: true })
  writeFileSync(join(root, STAMP_PATH), tree)
  console.log(`check stamp: ${tree.slice(0, 12)}, so pre-push can skip this tree`)
} catch {
  console.warn('check stamp: not written (no git here); pre-push will run its steps')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
