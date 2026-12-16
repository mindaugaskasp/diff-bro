import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface ConflictRepo {
  readonly dir: string
  readonly file: string
}

const scratch: string[] = []
let conflicted: ConflictRepo | null = null

const COMMITTER = {
  GIT_AUTHOR_NAME: 'T',
  GIT_AUTHOR_EMAIL: 't@e',
  GIT_COMMITTER_NAME: 'T',
  GIT_COMMITTER_EMAIL: 't@e'
}

function gitIn(dir: string): (...args: string[]) => void {
  const env = { ...process.env, ...COMMITTER }
  return (...args) => {
    execFileSync('git', args, { cwd: dir, env })
  }
}

// Expected to fail: the conflict is what the surface is for.
function mergeFeature(git: (...args: string[]) => void): void {
  try {
    git('merge', 'feature')
  } catch {
    return
  }
}

function threeBranches(dir: string, writeSide: (side: 'base' | 'theirs' | 'ours') => void): void {
  const git = gitIn(dir)
  git('init', '-q', '-b', 'main')
  writeSide('base')
  git('add', '.')
  git('commit', '-qm', 'base')
  git('checkout', '-qb', 'feature')
  writeSide('theirs')
  git('commit', '-qam', 'theirs')
  git('checkout', '-q', 'main')
  writeSide('ours')
  git('commit', '-qam', 'ours')
  mergeFeature(git)
}

const CONFIG_SIDES = {
  base: 'service: diff-engine\nreplicas: 3\nregion: eu-west-1\nkeep: yes\n',
  theirs: 'service: diff-engine\nreplicas: 9\nregion: eu-west-1\nkeep: yes\n',
  ours: 'service: diff-engine\nreplicas: 5\nregion: us-east-1\nkeep: yes\n'
}

// One conflict, made once and reused: the merge view is cancelled, leaving the file as git wrote it.
export function mergeConflictRepo(): ConflictRepo {
  if (conflicted) return conflicted
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-merge-'))
  const file = join(dir, 'config.yml')
  threeBranches(dir, (side) => {
    writeFileSync(file, CONFIG_SIDES[side])
  })
  conflicted = { dir, file }
  scratch.push(dir)
  return conflicted
}

const WALK_SIDES = { base: 3, theirs: 9, ours: 5 }
const BLOB_BYTE = { base: 1, theirs: 2, ours: 3 }
const WALK_NAMES = ['config.yml', 'deploy.yml', 'values.yml']

// Fresh per theme: main keeps its resolved set per repository root, so a reused one opens settled.
export function mergeWalkRepo(): ConflictRepo {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-walk-'))
  threeBranches(dir, (side) => {
    for (const name of WALK_NAMES)
      writeFileSync(
        join(dir, name),
        `service: diff-engine\nreplicas: ${String(WALK_SIDES[side])}\n`
      )
    writeFileSync(join(dir, 'logo.png'), Buffer.from([0x89, 0x50, 0x00, BLOB_BYTE[side]]))
  })
  scratch.push(dir)
  return { dir, file: join(dir, 'config.yml') }
}

export interface OpenedFiles {
  readonly first: string
  readonly second: string
}

let opened: OpenedFiles | null = null

export function openedFixtures(): OpenedFiles {
  if (opened) return opened
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-open-'))
  opened = { first: join(dir, 'config.yaml'), second: join(dir, 'config.prod.yaml') }
  writeFileSync(opened.first, 'service:\n  port: 8080\n')
  writeFileSync(opened.second, 'service:\n  port: 443\n')
  scratch.push(dir)
  return opened
}

export const scratchDirs = (): readonly string[] => scratch
