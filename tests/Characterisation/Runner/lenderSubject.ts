// The one file that knows what the Runner module is lent while the rest of
// main is legacy: the runners file in the profile, whether a snippet is
// secret, and Electron's dialogs over the asking window. The suite beside it
// is frozen through the conversion; only these bindings move.
//
// Electron and the stored library are stand-ins; the home folder is a
// temporary one, and nothing is written anywhere.
import { mkdtempSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import os, { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'

type Fields = Readonly<Record<string, unknown>>

interface Asked {
  readonly dialog: string
  readonly parent: unknown
  readonly options: unknown
}

interface ShownWindow {
  readonly name: string
  readonly webContents: object
}

interface World {
  readonly profile: string
  // The text kept under each store name.
  readonly stores: Map<string, string>
  // The windows open, each with its page.
  readonly windows: ShownWindow[]
  readonly asked: Asked[]
  readonly answer: Fields
}

// The outside world, as the suite sets it.
export const world: World = {
  profile: '/profiles/jane',
  stores: new Map(),
  windows: [],
  asked: [],
  answer: { response: 1 }
}

function askedOf(dialog: string, given: readonly unknown[]): Asked {
  const [parent, options] = given.length > 1 ? given : [null, given[0]]
  return { dialog, parent, options }
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/elsewhere')
  },
  ['BrowserWindow']: {
    fromWebContents: (contents: unknown): unknown =>
      world.windows.find((open) => open.webContents === contents) ?? null,
    ['getAllWindows']: (): ShownWindow[] => world.windows
  },
  // Main now asks over no window with the options alone, which Electron reads
  // as a null parent; recorded as one.
  dialog: {
    showMessageBox: async (...given: unknown[]): Promise<Fields> => {
      world.asked.push(askedOf('message', given))
      return Promise.resolve(world.answer)
    },
    showOpenDialog: async (...given: unknown[]): Promise<Fields> => {
      world.asked.push(askedOf('open', given))
      return Promise.resolve(world.answer)
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: { storeText: (name: string): string | null => world.stores.get(name) ?? null }
}))

export interface RunnerLender {
  readonly settingsFile: () => string
  readonly isSecretSnippet: (snippetId: unknown) => boolean
  readonly senderOf: (event: unknown) => unknown
  readonly showMessageBox: (event: unknown, options: unknown) => Promise<unknown>
  readonly showOpenDialog: (event: unknown, options: unknown) => Promise<unknown>
  readonly homedir: () => string
}

const scratch: string[] = []

// A home folder that is no one's.
export function newHome(): string {
  const home = mkdtempSync(join(tmpdir(), 'diffbro-runner-home-'))
  scratch.push(home)
  vi.spyOn(os, 'homedir').mockReturnValue(home)
  // Pushes the patched function through to every `import { homedir }`.
  syncBuiltinESMExports()
  return home
}

export async function loadLender(): Promise<RunnerLender> {
  vi.resetModules()
  world.stores.clear()
  world.windows.length = 0
  world.asked.length = 0
  const { runnerLent } = await import('../../../src/App/MainProcess/Runner/runnerLent')
  return runnerLent as unknown as RunnerLender
}

export function closeLender(): void {
  vi.restoreAllMocks()
  syncBuiltinESMExports()
  for (const folder of scratch.splice(0)) rmSync(folder, { recursive: true, force: true })
}

export function putSnippets(entries: readonly unknown[]): void {
  world.stores.set('snippets', JSON.stringify({ entries }))
}

export function putStore(name: string, entries: readonly unknown[]): void {
  world.stores.set(name, JSON.stringify({ entries }))
}

export function openWindow(name: string): ShownWindow {
  const made = { name, webContents: { page: name } }
  world.windows.push(made)
  return made
}
