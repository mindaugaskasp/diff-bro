import { ConflictAnswerService } from '../../../../src/Modules/Merge/Application/ConflictAnswerService'
import { ConflictWalkService } from '../../../../src/Modules/Merge/Application/ConflictWalkService'
import { MergeLaunchService } from '../../../../src/Modules/Merge/Application/MergeLaunchService'
import { MergeRunService } from '../../../../src/Modules/Merge/Application/MergeRunService'
import type { Git } from '../../../../src/Modules/Merge/Application/Ports/Git'
import type { MergeFiles } from '../../../../src/Modules/Merge/Application/Ports/MergeFiles'
import { StagesService } from '../../../../src/Modules/Merge/Application/StagesService'
import { HARDENING } from '../../../../src/Modules/Merge/Domain/Git/hardening'
import type { Ran } from '../../../../src/Modules/Merge/Application/Ports/Ran'

export const ROOT = '/repo'
export const CONFLICT = 'top\n<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> feature\nbottom\n'

export const bytesOf = (text: string): Uint8Array => Buffer.from(text, 'utf8')
const textOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString('utf8')

// A repository and a disk, held in memory.
export interface World {
  // Where git says the repository begins, or '' for none.
  root: string
  // What git still calls unmerged, in its order.
  unmerged: string[]
  // What `git show` answers, by what it is asked for: `:2:a.txt`, `HEAD:a.txt`.
  readonly shown: Map<string, Uint8Array>
  // Revisions git resolves, and the branch a ref names.
  readonly revisions: Set<string>
  readonly branches: Map<string, string>
  // Paths git does not track: it will not spell where they sit.
  readonly untracked: Set<string>
  readonly disk: Map<string, Uint8Array>
  readonly unwritable: Set<string>
  readonly verdicts: [string, string][]
  // Every vector run, without the hardening.
  readonly ran: string[][]
}

export function newWorld(): World {
  return {
    root: ROOT,
    unmerged: [],
    shown: new Map(),
    revisions: new Set(['HEAD']),
    branches: new Map([
      ['HEAD', 'main'],
      ['MERGE_HEAD', 'feature']
    ]),
    untracked: new Set(),
    disk: new Map(),
    unwritable: new Set(),
    verdicts: [],
    ran: []
  }
}

// Two files in conflict, as the index and the disk hold them.
export function conflictedWorld(names: readonly string[] = ['a.txt', 'b.txt']): World {
  const world = newWorld()
  world.unmerged = [...names]
  for (const name of names) {
    world.disk.set(`${ROOT}/${name}`, bytesOf(CONFLICT))
    world.shown.set(`:1:${name}`, bytesOf('base\n'))
    world.shown.set(`:2:${name}`, bytesOf(`ours ${name}\n`))
    world.shown.set(`:3:${name}`, bytesOf(`theirs ${name}\n`))
  }
  return world
}

const FAILED: Ran = { isDone: false, output: '', complaint: 'fatal' }
const told = (output: string): Ran => ({ isDone: true, output, complaint: '' })

function spelledPlace(world: World, file: string): Ran {
  const isInside = world.root !== '' && file.startsWith(`${world.root}/`)
  return isInside && !world.untracked.has(file)
    ? told(`${file.slice(world.root.length + 1)}\0`)
    : FAILED
}

type Answering = (world: World, last: string) => Ran

const ANSWERS = new Map<string, Answering>([
  ['--show-toplevel', (world): Ran => (world.root === '' ? FAILED : told(`${world.root}\n`))],
  [
    '--verify',
    (world, last): Ran =>
      world.revisions.has(last.replace('^{commit}', '')) ? told('c0ffee\n') : FAILED
  ],
  ['--diff-filter=U', (world): Ran => told(world.unmerged.map((rel) => `${rel}\0`).join(''))],
  ['--full-name', spelledPlace],
  [
    '--refs=refs/heads/*',
    (world, last): Ran => {
      const branch = world.branches.get(last)
      return branch === undefined ? FAILED : told(`${branch}\n`)
    }
  ]
])

function shownBytes(world: World, vector: readonly string[]): Uint8Array | null {
  return vector[HARDENING.length] === 'show' ? (world.shown.get(vector.at(-1) ?? '') ?? null) : null
}

export function gitOver(world: World): Git {
  return {
    run: (vector): Promise<Ran> => {
      const asked = vector.slice(HARDENING.length)
      world.ran.push(asked)
      const bytes = shownBytes(world, vector)
      if (asked[0] === 'show') return Promise.resolve(bytes ? told(textOf(bytes)) : FAILED)
      const answering = asked.map((word) => ANSWERS.get(word)).find(Boolean)
      return Promise.resolve(answering ? answering(world, asked.at(-1) ?? '') : FAILED)
    },
    runBytes: (vector): Promise<{ isDone: boolean; bytes: Uint8Array }> => {
      world.ran.push(vector.slice(HARDENING.length))
      const bytes = shownBytes(world, vector)
      return Promise.resolve({ isDone: bytes !== null, bytes: bytes ?? new Uint8Array(0) })
    }
  }
}

function keep(world: World, path: string, bytes: Uint8Array): void {
  if (world.unwritable.has(path)) throw new Error(`EACCES: ${path}`)
  world.disk.set(path, bytes)
}

export function filesOver(world: World): MergeFiles {
  return {
    copyAt: (path): ReturnType<MergeFiles['copyAt']> => {
      const bytes = world.disk.get(path) ?? null
      return { size: bytes?.byteLength ?? 0, bytes }
    },
    keepText: (path, text): void => {
      keep(world, path, bytesOf(text))
    },
    keepBytes: (path, bytes): void => {
      keep(world, path, bytes)
    },
    isVerdictLeft: (path, verdict) => world.verdicts.push([path, verdict]) > 0,
    folderOf: (path) => path.slice(0, path.lastIndexOf('/')),
    nameOf: (path) => path.slice(path.lastIndexOf('/') + 1),
    inFolder: (folder, rel) => `${folder}/${rel}`,
    relativeTo: (folder, file) => file.slice(folder.length + 1)
  }
}

export interface Services {
  readonly walk: ConflictWalkService
  readonly stages: StagesService
  readonly answers: ConflictAnswerService
  readonly launch: MergeLaunchService
  readonly run: MergeRunService
}

export function servicesOver(world: World): Services {
  const [git, files] = [gitOver(world), filesOver(world)]
  const walk = new ConflictWalkService(git, files)
  const stages = new StagesService(git, { bytesOf })
  const answers = new ConflictAnswerService({ walk, stages, git, files, textOf })
  const launch = new MergeLaunchService(files)
  const run = new MergeRunService({ walk, answers, launch, stages, files, textOf })
  return { walk, stages, answers, launch, run }
}

export const diskText = (world: World, path: string): string | null => {
  const bytes = world.disk.get(path)
  return bytes ? textOf(bytes) : null
}
