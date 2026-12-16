// Real repositories for the suites: a conflict is only a conflict to git.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { repositoryEnv } from '../../Modules/Merge/repositoryEnv.ts'

const AUTHOR = {
  GIT_AUTHOR_NAME: 'T',
  GIT_AUTHOR_EMAIL: 't@e',
  GIT_COMMITTER_NAME: 'T',
  GIT_COMMITTER_EMAIL: 't@e'
}

const made: string[] = []

export interface Repository {
  readonly dir: string
  git(...args: string[]): string
  put(name: string, body: string | Uint8Array): void
  pathOf(name: string): string
}

export function temporaryFolder(prefix = 'diffbro-merge-'): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)))
  made.push(dir)
  return dir
}

export function removeFolders(): void {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
}

export function newRepository(): Repository {
  const dir = temporaryFolder()
  const git = (...args: string[]): string =>
    execFileSync('git', args, {
      cwd: dir,
      env: repositoryEnv(AUTHOR),
      // What git complains of is the fixture's, never the terminal's.
      stdio: ['ignore', 'pipe', 'ignore']
    }).toString()
  const put = (name: string, body: string | Uint8Array): void => {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), body)
  }
  git('init', '-q', '-b', 'main')
  git('config', 'core.autocrlf', 'false')
  return { dir, git, put, pathOf: (name) => join(dir, name) }
}

type Bodies = Readonly<Record<string, string | Uint8Array>>

// What each side made of a file, by name: `main` merges `feature` and git
// leaves every file in conflict.
export function conflictedRepository(
  names: readonly string[] = ['alpha.txt', 'beta.txt'],
  sides: { ancestor?: Bodies; ours?: Bodies; theirs?: Bodies } = {}
): Repository {
  const repo = newRepository()
  const commit = (
    branch: 'ancestor' | 'ours' | 'theirs',
    fallback: (name: string) => string
  ): void => {
    for (const name of names) repo.put(name, sides[branch]?.[name] ?? fallback(name))
    repo.git('add', '.')
    repo.git('commit', '-qm', branch)
  }
  commit('ancestor', () => 'top\nbase\nbottom\n')
  repo.git('checkout', '-qb', 'feature')
  commit('theirs', (name) => `top\ntheirs ${name}\nbottom\n`)
  repo.git('checkout', '-q', 'main')
  commit('ours', (name) => `top\nours ${name}\nbottom\n`)
  try {
    repo.git('merge', 'feature')
  } catch {
    // The conflict the suites are about.
  }
  return repo
}
