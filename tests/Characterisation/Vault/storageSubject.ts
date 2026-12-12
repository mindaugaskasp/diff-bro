// The one file that knows where this install's storage folder lives: where it
// is, the named stores a window reads and writes, and moving it. The suite
// beside it was frozen through the conversion; only these bindings moved. The
// module is reached the way the app reaches it: through src/main/vault.js and
// src/main/appData.js, over Electron.
//
// Electron's dialogs and shell are stand-ins that record what they were asked.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import type { Route } from '../../../src/Shared/Ipc/route'
import type { Result } from '../../../src/Shared/Kernel/Result'
import type { SyncRoute } from '../../../src/Shared/Ipc/syncRoute'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => Promise<unknown>
type SyncListener = (request: unknown) => unknown

interface Script {
  // The folder the person picks, or null when they close the picker.
  picked: string | null
  isConfirmed: boolean
  // What each confirmation said.
  readonly confirmations: Fields[]
  // What was handed to the OS: ['open', path] or ['select', path].
  readonly handed: [string, string][]
  // 'relaunch', then 'exit 0'.
  readonly restarts: string[]
  backupOffers: number
}

interface World {
  profile: string
  script: Script
  handlers: Map<string, Listener>
  syncHandlers: Map<string, SyncListener>
}

const newScript = (): Script => ({
  picked: null,
  isConfirmed: true,
  confirmations: [],
  handed: [],
  restarts: [],
  backupOffers: 0
})

const world: World = {
  profile: '',
  script: newScript(),
  handlers: new Map(),
  syncHandlers: new Map()
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/nowhere'),
    relaunch: (): void => {
      world.script.restarts.push('relaunch')
    },
    exit: (code: number): void => {
      world.script.restarts.push(`exit ${String(code)}`)
    }
  },
  dialog: {
    showOpenDialog: (): Promise<Fields> =>
      Promise.resolve(
        world.script.picked === null
          ? { canceled: true, filePaths: [] }
          : { canceled: false, filePaths: [world.script.picked] }
      ),
    showMessageBox: (options: Fields): Promise<Fields> => {
      world.script.confirmations.push(options)
      return Promise.resolve({ response: world.script.isConfirmed ? 0 : 1 })
    }
  },
  shell: {
    openPath: (path: string): void => {
      world.script.handed.push(['open', path])
    },
    showItemInFolder: (path: string): void => {
      world.script.handed.push(['select', path])
    }
  }
}))

// An answer, read by meaning: what it told, why it refused, or that the
// person backed out. A request the channel's schema refuses is a refusal.
function toldOf(answer: Result<Fields | null, unknown>): Fields {
  if (answer.ok) return answer.value ?? {}
  return answer.error === 'cancelled' ? { isCancelled: true } : { refusal: answer.error }
}

async function outcomeOf(asked: Promise<unknown> | undefined): Promise<Fields> {
  try {
    return toldOf((await asked) as Result<Fields | null, unknown>)
  } catch (fault) {
    const message = fault instanceof Error ? fault.message : String(fault)
    return { refusal: message.startsWith('bad-request') ? 'bad-request' : message }
  }
}

export interface Storage {
  // The profile folder, where the data lives until it is moved.
  readonly profile: string
  // Where the profile records a move.
  readonly pointerFile: string
  readonly script: Script
  readonly folder: () => string
  readonly fileAt: (name: string) => string
  // A window's stores: the text kept under a name, or null.
  readonly storedText: (name: unknown) => unknown
  readonly save: (name: unknown, contents: unknown) => Promise<Fields>
  // What main itself reads.
  readonly settings: () => unknown
  readonly snippetStoreText: () => string | null
  readonly vaultStoreText: () => string | null
  readonly location: () => Promise<Fields>
  readonly choose: () => Promise<Fields>
  readonly reset: () => Promise<Fields>
  readonly reveal: () => Promise<Fields>
  readonly revealStore: (name: unknown) => Promise<Fields>
  readonly relaunch: () => Promise<unknown>
}

export function newRoot(): string {
  return mkdtempSync(join(tmpdir(), 'diffbro-vault-data-'))
}

export function removeRoot(root: string): void {
  rmSync(root, { recursive: true, force: true })
}

// A fresh process over a profile folder: nothing it read before is remembered.
export async function openStorage(profile: string): Promise<Storage> {
  vi.resetModules()
  mkdirSync(profile, { recursive: true })
  Object.assign(world, {
    profile,
    script: newScript(),
    handlers: new Map(),
    syncHandlers: new Map()
  })
  const lender = (await import('../../../src/main/appData.js')) as Record<string, unknown>
  const { vault } = (await import('../../../src/main/vault.js')) as {
    vault: { routes: Route[]; syncRoutes: SyncRoute[] }
  }
  // Loaded with the lenders, so both hold the same error classes.
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const { registerSyncChannels } = await import('../../../src/Shared/Ipc/registerSyncChannels')
  const run = (name: string, ...given: readonly unknown[]): unknown =>
    (lender[name] as (...passed: readonly unknown[]) => unknown)(...given)
  run('setBackupHook', () => {
    world.script.backupOffers += 1
  })
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener),
    listenSync: (name: string, listener: SyncListener): void =>
      void world.syncHandlers.set(name, listener)
  }
  registerChannels(host, vault.routes, (): void => undefined)
  registerSyncChannels(host, vault.syncRoutes, (): void => undefined)
  const answerOf = (channel: string, request: unknown = {}): Promise<Fields> =>
    outcomeOf(world.handlers.get(channel)?.({}, request))
  return {
    profile,
    pointerFile: join(profile, 'data-location.json'),
    script: world.script,
    folder: () => run('getDataDir') as string,
    fileAt: (name) => run('dataFile', name) as string,
    storedText: (name): unknown => {
      const answer = world.syncHandlers.get('store:load')?.({ name }) as Result<
        unknown,
        never
      > | null
      return answer?.ok === true ? answer.value : null
    },
    save: (name, contents) => answerOf('store:save', { name, contents }),
    settings: () => run('readSettings'),
    snippetStoreText: () => run('readSnippetStore') as string | null,
    vaultStoreText: () => run('readVaultStore') as string | null,
    location: () => answerOf('datadir:get'),
    choose: () => answerOf('datadir:choose'),
    reset: () => answerOf('datadir:reset'),
    reveal: () => answerOf('datadir:reveal'),
    revealStore: (name) => answerOf('store:reveal', { name }),
    relaunch: () => answerOf('app:relaunch')
  }
}
