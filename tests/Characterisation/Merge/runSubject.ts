// The one file that knows where a `git mergetool` run lives: the launch git
// makes for one conflicted file, the list of every file in conflict, and the
// channels a window answers through. The suites beside it are frozen through
// the conversion; only these bindings move.
//
// The repositories are real. Electron's channel registry is a map, and what
// main prints to the terminal is a catalogue key.
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { vi } from 'vitest'
import {
  conflictTally as legacyTally,
  entryFor,
  isRepoRelative as legacyIsRepoRelative,
  pickEntry,
  visibleEntries
} from '../../../src/main/conflictList.js'
import {
  MAX_MERGE_BYTES as LEGACY_MAX_BYTES,
  hasConflictMarkers as legacyHasMarkers,
  isBinaryBuffer as legacyIsBinary
} from '../../../src/main/mergeGuards.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown
type Listener = (event: unknown, ...given: readonly unknown[]) => unknown

// ── what a merge refuses, and what a row is ──────────────────────────────────

export const MAX_MERGE_BYTES: number = LEGACY_MAX_BYTES

export function isBinary(bytes: Uint8Array): boolean {
  return (legacyIsBinary as Loose)(Buffer.from(bytes)) as boolean
}

export function hasConflictMarkers(text: unknown): boolean {
  return (legacyHasMarkers as Loose)(text) as boolean
}

// How many regions a working copy still shows.
export function conflictTally(text: unknown): number {
  return (legacyTally as Loose)(text) as number
}

export function isRepoRelative(path: unknown): boolean {
  return legacyIsRepoRelative(path)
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

const legacyRead = ({ size, bytes }: Read): Fields => ({
  ...(size === undefined ? {} : { size }),
  buffer: bytes === null ? null : Buffer.from(bytes)
})

export function entryOf(rel: unknown, read: Read): Entry | null {
  return (entryFor as Loose)({ rel, ...legacyRead(read) }) as Entry | null
}

export function entriesOf(
  paths: readonly string[],
  bytesAt: (rel: string) => Read,
  resolved?: ReadonlySet<string>
): Entry[] {
  const source = { paths, ['read']: (rel: string): Fields => legacyRead(bytesAt(rel)) }
  return (visibleEntries as Loose)(resolved ? { ...source, resolved } : source) as Entry[]
}

// The row a window named by its index, or null.
export function pickedEntry(entries: readonly Entry[], index: unknown): Entry | null {
  return (pickEntry as Loose)(entries, index) as Entry | null
}

// ── a run ────────────────────────────────────────────────────────────────────

const world: { handlers: Map<string, Listener>; printed: string[] } = {
  handlers: new Map(),
  printed: []
}

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, listener: Listener): void => {
      world.handlers.set(channel, listener)
    }
  }
}))

vi.mock('../../../src/main/i18n.js', () => ({ t: (key: string): string => key }))

// What a row shows a window: never a path.
export interface Row {
  readonly name: string
  readonly dir: string
  readonly tally: number
  readonly state: string
}

// What a launch came to: the window was shown a merge, main refused it in
// the terminal, or the launcher was released at once.
export type Launched =
  | { readonly kind: 'shown'; readonly shown: Fields }
  | { readonly kind: 'refused'; readonly key: string }
  | { readonly kind: 'released' }

export type Outcome = Fields & { readonly isDone: boolean }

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

function outcomeOf(answer: unknown): Outcome {
  const { ok: isDone, error, ...told } = answer as Fields
  return { ...told, isDone: isDone === true, ...(error === undefined ? {} : { reason: error }) }
}

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5))

// A launch settles when the window is shown something, the terminal is told
// why not, or the launcher is released.
async function settledLaunch(merged: string, shown: Fields[]): Promise<Launched> {
  for (let tries = 0; tries < 2000; tries += 1) {
    const [payload] = shown
    if (payload) return { kind: 'shown', shown: payload }
    const [key] = world.printed.splice(0)
    if (key !== undefined) return { kind: 'refused', key: key.trim() }
    if (existsSync(sentinelOf(merged))) return { kind: 'released' }
    await pause()
  }
  throw new Error('the launch never settled')
}

// A fresh main process: no walk, no merge in progress.
export async function openApp(): Promise<App> {
  vi.resetModules()
  world.handlers = new Map()
  world.printed = []
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    world.printed.push(String(text))
    return true
  })
  const route = (await import('../../../src/main/mergeRoute.js')) as unknown as {
    routeMerge: (command: Fields, deliver: (payload: Fields) => void) => void
    registerMergeIpc: () => void
  }
  route.registerMergeIpc()
  const call = (channel: string, ...given: unknown[]): Promise<unknown> =>
    Promise.resolve(world.handlers.get(channel)?.({}, ...given))
  return {
    launch: (merged): Promise<Launched> => {
      const shown: Fields[] = []
      const command = { merged, local: `${merged}.LOCAL`, remote: `${merged}.REMOTE` }
      route.routeMerge(command, (payload) => void shown.push(payload))
      return settledLaunch(merged, shown)
    },
    rows: () => call('merge:list') as Promise<Row[]>,
    save: async (text) => outcomeOf(await call('merge:write', text)),
    cancel: async () => outcomeOf(await call('merge:cancel')),
    take: async (index, side) => outcomeOf(await call('merge:take', index, side)),
    open: async (index) => outcomeOf(await call('merge:open', index)),
    endWalk: async (): Promise<void> => {
      await call('merge:endWalk')
    }
  }
}
