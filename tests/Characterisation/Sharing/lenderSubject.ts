// The one file that knows what the rest of main reaches Sharing through: the
// identity, the trust store under the names the LAN and mail lenders use, and
// Electron's dialogs, clipboard and keychain as the module is lent them. The
// suite beside it is frozen through the conversion; only these bindings move.
//
// Electron is a stand-in that answers as the suite scripts it; the profile is
// a folder made for each case.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import type { Route } from '../../../src/Shared/Ipc/route'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => Promise<unknown>

interface World {
  profile: string
  // What the next open or save dialog answers, as Electron would.
  picked: Fields
  readonly dialogs: unknown[][]
  clipboardText: string
  readonly readable: Set<string>
  readonly handlers: Map<string, Listener>
}

export const world: World = {
  profile: '',
  picked: { canceled: true, filePaths: [] },
  dialogs: [],
  clipboardText: '',
  readable: new Set(),
  handlers: new Map()
}

const WRAPPED_PREFIX = 'keychain:'

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/nowhere')
  },
  shell: {},
  dialog: {
    showOpenDialog: async (...given: unknown[]): Promise<Fields> => {
      world.dialogs.push(given)
      return Promise.resolve(world.picked)
    },
    showSaveDialog: async (...given: unknown[]): Promise<Fields> => {
      world.dialogs.push(given)
      return Promise.resolve(world.picked)
    }
  },
  clipboard: {
    ['readText']: (): string => world.clipboardText,
    ['writeText']: (text: string): void => {
      world.clipboardText = text
    }
  },
  safeStorage: {
    isEncryptionAvailable: (): boolean => true,
    ['getSelectedStorageBackend']: (): string => 'gnome_libsecret',
    encryptString: (text: string): Buffer =>
      Buffer.from(WRAPPED_PREFIX + Buffer.from(text).toString('hex')),
    decryptString: (wrapped: Buffer): string =>
      Buffer.from(wrapped.toString().slice(WRAPPED_PREFIX.length), 'hex').toString()
  }
}))

vi.mock('../../../src/App/MainProcess/Comparison/comparison', () => ({
  COMPARISON: {
    mayReadPath: (path: unknown): boolean => typeof path === 'string' && world.readable.has(path)
  }
}))

export interface Lender {
  readonly ['getIdentity']: () => Promise<Fields>
  readonly decryptionIdentities: () => Promise<Fields[]>
  readonly pubWithLabel: (label: unknown) => Promise<Fields>
  readonly keyFileBasename: (label: string, fingerprint: string) => string
  readonly ['readTrusted']: () => Promise<Fields[]>
  readonly storeTrusted: (key: unknown, fingerprint: string, label: unknown) => Promise<void>
  readonly checkedTrustedName: (fingerprint: unknown, label: unknown) => Promise<Fields>
  readonly addressesFor: (fingerprints: unknown) => Promise<Fields>
  readonly removeTrusted: (fingerprint: unknown) => Promise<Fields>
  readonly sealAndWrite: (request: Fields) => Promise<Fields>
  readonly onIdentityPersisted: (listener: () => void) => void
}

export interface Opened {
  readonly lender: Lender
  // A channel's answer, as the window reads it.
  readonly ask: (channel: string, request?: Fields) => Promise<unknown>
}

export function newProfile(): string {
  return mkdtempSync(join(tmpdir(), 'diffbro-sharing-lender-'))
}

export function removeProfile(profile: string): void {
  rmSync(profile, { recursive: true, force: true })
}

// A fresh main process over a profile.
export async function openLender(profile: string): Promise<Opened> {
  vi.resetModules()
  Object.assign(world, { profile, picked: { canceled: true, filePaths: [] }, clipboardText: '' })
  world.dialogs.length = 0
  world.readable.clear()
  world.handlers.clear()
  const { SHARING: sharing } = await import('../../../src/App/MainProcess/Sharing/sharing')
  const { SHARING_LENT: sharingLent } =
    await import('../../../src/App/MainProcess/Sharing/sharingLent')
  const share = { ...sharingLent, sharing } as unknown as Lender & {
    sharing: { routes: Route[] }
  }
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, share.sharing.routes, (): void => undefined)
  return {
    lender: share,
    ask: async (channel, request = {}) => world.handlers.get(channel)?.({ sender: {} }, request)
  }
}
