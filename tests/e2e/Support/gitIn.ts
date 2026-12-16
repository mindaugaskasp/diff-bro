import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

export type Git = (...args: string[]) => Buffer

const IDENTITY = {
  GIT_AUTHOR_NAME: 'T',
  GIT_AUTHOR_EMAIL: 't@e',
  GIT_COMMITTER_NAME: 'T',
  GIT_COMMITTER_EMAIL: 't@e'
}

// The developer's own config (hooks, signing, a default branch, autocrlf) never reaches a test repo.
// HOME names a folder inside .git that is never created, so it goes when the repo does.
export function gitIn(dir: string): Git {
  const home = join(dir, '.git', 'no-home')
  const env = {
    ...process.env,
    ...IDENTITY,
    HOME: home,
    XDG_CONFIG_HOME: home,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(home, 'gitconfig')
  }
  return (...args) => execFileSync('git', args, { cwd: dir, env })
}
