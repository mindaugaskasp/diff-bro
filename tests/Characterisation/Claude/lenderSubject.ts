// The one file that knows what the Claude module is lent while the rest of
// main is legacy: the profile, the vault key, Electron's question over the
// asking window, the inbox's folder and its watch, and the user's machine.
// The suite beside it is frozen through the conversion; only these bindings
// move.
//
// Electron and the vault are stand-ins. The home folder is a temporary one,
// and the only folders made are under the OS's temporary directory.
import { mkdtempSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import os, { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'

type Fields = Readonly<Record<string, unknown>>

interface ShownWindow {
  readonly name: string
  readonly webContents: { readonly sent: string[]; send(channel: string): void }
}

interface Asked {
  readonly parent: unknown
  readonly options: unknown
}

interface Watched {
  readonly directory: unknown
  readonly listener: unknown
}

interface World {
  isPackaged: boolean
  // The vault key, or null while it cannot be read.
  key: Uint8Array | null
  readonly windows: ShownWindow[]
  readonly asked: Asked[]
  readonly watched: Watched[]
}

// The outside world, as the suite sets it.
export const world: World = {
  isPackaged: true,
  key: null,
  windows: [],
  asked: [],
  watched: []
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? '/profiles/jane' : '/elsewhere'),
    ['getAppPath']: (): string => '/repo',
    get isPackaged(): boolean {
      return world.isPackaged
    }
  },
  ['BrowserWindow']: {
    fromWebContents: (contents: unknown): unknown =>
      world.windows.find((open) => open.webContents === contents) ?? null,
    ['getAllWindows']: (): ShownWindow[] => world.windows
  },
  // Main now asks over no window with the options alone, which Electron reads
  // as the undefined parent the lender used to pass; recorded as one.
  dialog: {
    showMessageBox: async (...given: unknown[]): Promise<Fields> => {
      const [parent, options] = given.length > 1 ? given : [undefined, given[0]]
      world.asked.push({ parent, options })
      return Promise.resolve({ response: 0 })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: {
    key: async (): Promise<Uint8Array> =>
      world.key ? Promise.resolve(world.key) : Promise.reject(new Error('locked'))
  }
}))

// The watch is recorded: a folder is made for real, under the temporary one.
const watching = vi.hoisted(() => ({
  watch: (directory: unknown, listener: unknown): object => {
    world.watched.push({ directory, listener })
    return {}
  }
}))

vi.mock('fs', async (importOriginal) => {
  const original = await importOriginal<Readonly<Record<string, unknown>>>()
  return { ...original, ...watching, default: { ...original, ...watching } }
})
vi.mock('node:fs', async (importOriginal) => {
  const original = await importOriginal<Readonly<Record<string, unknown>>>()
  return { ...original, ...watching, default: { ...original, ...watching } }
})

export interface ClaudeLender {
  readonly profile: () => string
  readonly vaultKey: () => Promise<unknown>
  readonly showMessageBox: (event: unknown, options: unknown) => Promise<unknown>
  readonly launch: () => unknown
  readonly announceInbox: () => void
  readonly watchFolder: (directory: string, onChange: () => void) => void
  readonly homedir: () => string
  readonly platform: string
  readonly environment: () => unknown
  readonly runProgram: (file: string, args: string[], options: object) => Promise<unknown>
}

const scratch: string[] = []

export function newFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'diffbro-claude-lender-'))
  scratch.push(folder)
  return folder
}

// A home folder that is no one's.
export function newHome(): string {
  const home = newFolder()
  vi.spyOn(os, 'homedir').mockReturnValue(home)
  // Pushes the patched function through to every `import { homedir }`.
  syncBuiltinESMExports()
  return home
}

export async function loadLender(): Promise<ClaudeLender> {
  vi.resetModules()
  Object.assign(world, { isPackaged: true, key: null })
  world.windows.length = 0
  world.asked.length = 0
  world.watched.length = 0
  const { claudeLent } = await import('../../../src/App/MainProcess/Claude/claudeLent')
  return claudeLent as unknown as ClaudeLender
}

export function closeLender(): void {
  vi.restoreAllMocks()
  syncBuiltinESMExports()
  for (const folder of scratch.splice(0)) rmSync(folder, { recursive: true, force: true })
}

export function openWindow(name: string): ShownWindow {
  const made: ShownWindow = {
    name,
    webContents: {
      sent: [],
      send(channel): void {
        this.sent.push(channel)
      }
    }
  }
  world.windows.push(made)
  return made
}
