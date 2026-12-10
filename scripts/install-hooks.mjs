// `npm install` points git at .githooks/. It never fails an install: the Docker
// image and CI install from a tree that is not a git checkout, and there is
// nothing to hook there.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

if (existsSync(new URL('../.git', import.meta.url))) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' })
  } catch {
    console.warn('hooks: could not set core.hooksPath; run `git config core.hooksPath .githooks`')
  }
}
