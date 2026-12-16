import { execFileSync } from 'node:child_process'

export type Git = (...args: string[]) => Buffer

const IDENTITY = {
  GIT_AUTHOR_NAME: 'T',
  GIT_AUTHOR_EMAIL: 't@e',
  GIT_COMMITTER_NAME: 'T',
  GIT_COMMITTER_EMAIL: 't@e'
}

export function gitIn(dir: string): Git {
  const env = { ...process.env, ...IDENTITY }
  return (...args) => execFileSync('git', args, { cwd: dir, env })
}
