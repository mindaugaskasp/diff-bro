// The one file that knows where a `git mergetool` run lives: the launch git
// makes for one conflicted file, the list of every file in conflict, and the
// channels a window answers through. The suites beside it are frozen through
// the conversion; only these bindings move.
//
// The repositories are real, and the channel registry is a map.
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { conflictEntries } from '../../../src/Modules/Merge/Domain/ConflictEntry/conflictEntries'
import { conflictTally as moduleTally } from '../../../src/Modules/Merge/Domain/ConflictEntry/conflictTally'
import { entryOf as moduleEntryOf } from '../../../src/Modules/Merge/Domain/ConflictEntry/entryOf'
import { hasConflictMarkers as moduleHasMarkers } from '../../../src/Modules/Merge/Domain/ConflictEntry/hasConflictMarkers'
import { isBinary as moduleIsBinary } from '../../../src/Modules/Merge/Domain/ConflictEntry/isBinary'
import { isRepoRelative as moduleIsRepoRelative } from '../../../src/Modules/Merge/Domain/ConflictEntry/isRepoRelative'
import { MAX_MERGE_BYTES as MODULE_MAX_BYTES } from '../../../src/Modules/Merge/Domain/ConflictEntry/maxMergeBytes'
import { pickedEntry as modulePickedEntry } from '../../../src/Modules/Merge/Domain/ConflictEntry/pickedEntry'
import { startMerge } from '../../../src/Modules/Merge/index'
import { registerChannels } from '../../../src/Shared/Ipc/registerChannels'
import type { Result } from '../../../src/Shared/Kernel/Result'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => unknown

// ── what a merge refuses, and what a row is ──────────────────────────────────

export const MAX_MERGE_BYTES: number = MODULE_MAX_BYTES

export function isBinary(bytes: Uint8Array): boolean {
  return moduleIsBinary(bytes)
}

export function hasConflictMarkers(text: unknown): boolean {
  return moduleHasMarkers(text as string | null | undefined)
}

// How many regions a working copy still shows.
export function conflictTally(text: unknown): number {
  return moduleTally(text as string | null | undefined)
}

export function isRepoRelative(path: unknown): boolean {
  return moduleIsRepoRelative(path)
}

// A row of the list, as main holds it: the path never leaves main.
export interface Entry {
  readonly rel: string
  readonly name: string
  readonly dir: string
  readonly tally: number
  readonly state: string
}

export interface Read {
  readonly size?: number
  readonly bytes: Uint8Array | null
}

type ModuleEntry = NonNullable<ReturnType<typeof moduleEntryOf>>

export function entryOf(rel: unknown, read: Read): Entry | null {
  return moduleEntryOf(rel, read)
}

export function entriesOf(
  paths: readonly string[],
  bytesAt: (rel: string) => Read,
  resolved?: ReadonlySet<string>
): Entry[] {
  return conflictEntries({ paths, copyOf: bytesAt, resolved })
}

// The row a window named by its index, or null.
export function pickedEntry(entries: readonly Entry[], index: unknown): Entry | null {
  return modulePickedEntry(entries as readonly ModuleEntry[], index)
}

// ── a run ────────────────────────────────────────────────────────────────────

// What a row shows a window: never a path.
interface Row {
  readonly name: string
  readonly dir: string
  readonly tally: number
  readonly state: string
}

// What a launch came to: the window was shown a merge, main refused it in
// the terminal, or the launcher was released at once.
type Launched =
  | { readonly kind: 'shown'; readonly shown: Fields }
  | { readonly kind: 'refused'; readonly key: string }
  | { readonly kind: 'released' }

type Outcome = Fields & { readonly isDone: boolean }

export interface App {
  // git launches the tool for one file, with the two sides it copied out.
  launch(merged: string): Promise<Launched>
  rows(): Promise<Row[]>
  save(text: unknown): Promise<Outcome>
  cancel(): Promise<Outcome>
  // Answers a whole file from one side, without opening it.
  take(index: unknown, side: unknown): Promise<Outcome>
  open(index: unknown): Promise<Outcome>
  endWalk(): Promise<void>
}

const sentinelOf = (merged: string): string => `${merged}.diffbro-merge-done`

// What the launcher waiting on a file was told, or null while it still waits.
// Reading it takes it, as the launcher does.
export function takenVerdict(merged: string): string | null {
  const sentinel = sentinelOf(merged)
  if (!existsSync(sentinel)) return null
  const verdict = readFileSync(sentinel, 'utf8')
  rmSync(sentinel)
  return verdict
}

type Answer = Result<unknown, unknown>

// What a channel told, beside whether it was done; what is nothing is left out.
function toldOf(answer: Answer): Fields {
  const told = answer.ok && typeof answer.value === 'object' ? answer.value : null
  return Object.fromEntries(Object.entries(told ?? {}).filter(([, field]) => field !== null))
}

function outcomeOf(answer: Answer): Outcome {
  if (answer.ok) return { ...toldOf(answer), isDone: true }
  return { isDone: false, reason: answer.error }
}

// A row answered whole says whether it was the launch's own.
function takenOutcome(answer: Answer): Outcome {
  if (!answer.ok) return { isDone: false, reason: answer.error, wasCurrent: false }
  return { isDone: true, wasCurrent: toldOf(answer)['isCurrent'] === true }
}

const toldRows = (answer: Answer): Row[] => (answer.ok ? (answer.value as Row[]) : [])

// A fresh main process: no walk, no merge in progress.
export function openApp(): Promise<App> {
  const merge = startMerge({
    installing: () => ({ home: tmpdir(), platform: process.platform, executable: '', entry: null }),
    isRegisterConfirmed: () => Promise.resolve(false),
    leftoversFolder: () => tmpdir()
  })
  const handlers = new Map<string, Listener>()
  const host = {
    listen: (name: string, listener: Listener): void => void handlers.set(name, listener)
  }
  registerChannels(host, merge.routes, (): void => undefined)
  const call = async (channel: string, request: Fields = {}): Promise<Answer> =>
    (await handlers.get(channel)?.({}, request)) as Answer
  return Promise.resolve({
    launch: (merged): Promise<Launched> => merge.launch(merged),
    rows: async () => toldRows(await call('merge:list')),
    save: async (text) => outcomeOf(await call('merge:write', { text })),
    // Nothing declined says so, and no more.
    cancel: async () => ({ isDone: (await call('merge:cancel')).ok }),
    take: async (index, side) => takenOutcome(await call('merge:take', { index, side })),
    open: async (index) => outcomeOf(await call('merge:open', { index })),
    endWalk: async (): Promise<void> => {
      await call('merge:endWalk')
    }
  })
}
