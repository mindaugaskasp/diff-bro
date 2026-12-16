// The one file that knows where the vault key lives: how it is made, kept and
// read, and the two channels that seal and open with it. The suite beside it
// was frozen through the conversion; only these bindings moved. The module is
// reached the way the app reaches it: through src/App/MainProcess/Vault/vault.ts, over Electron.
//
// The OS keychain is a stand-in that wraps a text reversibly, so a wrapped key
// file can be told from a plain one.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import type { Route } from '../../../src/Shared/Ipc/route'
import type { Result } from '../../../src/Shared/Kernel/Result'
import { type Box, boxOf, keptBox } from './cryptSubject'

type Listener = (event: unknown, request: unknown) => Promise<unknown>

interface Keychain {
  isAvailable: boolean
  // Present, but refusing to unwrap anything.
  isLocked: boolean
}

interface World {
  profile: string
  keychain: Keychain
  handlers: Map<string, Listener>
}

const world: World = {
  profile: '',
  keychain: { isAvailable: true, isLocked: false },
  handlers: new Map()
}

// How the stand-in keychain marks what it wrapped.
export const WRAPPED_PREFIX = 'keychain:'

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/nowhere')
  },
  dialog: {},
  shell: {},
  safeStorage: {
    isEncryptionAvailable: (): boolean => world.keychain.isAvailable,
    ['getSelectedStorageBackend']: (): string => 'gnome_libsecret',
    encryptString: (text: string): Buffer =>
      Buffer.from(WRAPPED_PREFIX + Buffer.from(text).toString('hex')),
    decryptString: (wrapped: Buffer): string => {
      const text = wrapped.toString()
      if (world.keychain.isLocked || !text.startsWith(WRAPPED_PREFIX)) throw new Error('locked')
      return Buffer.from(text.slice(WRAPPED_PREFIX.length), 'hex').toString()
    }
  }
}))

export interface Refusal {
  readonly refusal: string
}

// One running app over a profile folder.
export interface Vault {
  readonly folder: string
  readonly keyFile: string
  readonly keychain: Keychain
  // The key, made on first use; or why it cannot be had.
  readonly key: () => Promise<Uint8Array | Refusal>
  // The key only if one was already made: a second process never makes one.
  readonly existingKey: () => Promise<Uint8Array | Refusal>
  // The two channels, as a window calls them.
  readonly seal: (plaintext: unknown, bound: unknown) => Promise<Box | Refusal>
  readonly open: (box: unknown, bound: unknown) => Promise<unknown>
}

const isRefusal = (answer: unknown): boolean =>
  typeof answer === 'object' && answer !== null && 'refusal' in answer

const refusalOf = (fault: unknown): Refusal => ({
  refusal: fault instanceof Error ? fault.message : String(fault)
})

// An answer, read by meaning: what it told, or why it refused. A request the
// channel's schema refuses is a refusal like any other.
async function outcomeOf(asked: Promise<unknown> | undefined): Promise<unknown> {
  try {
    const answer = (await asked) as Result<unknown, unknown>
    return answer.ok ? answer.value : { refusal: answer.error }
  } catch (fault) {
    const { refusal } = refusalOf(fault)
    return { refusal: refusal.startsWith('bad-request') ? 'bad-request' : refusal }
  }
}

export function newFolder(): string {
  return mkdtempSync(join(tmpdir(), 'diffbro-vault-key-'))
}

export function removeFolder(folder: string): void {
  rmSync(folder, { recursive: true, force: true })
}

async function keyOr(read: unknown): Promise<Uint8Array | Refusal> {
  try {
    return await (read as () => Promise<Uint8Array>)()
  } catch (fault) {
    return refusalOf(fault)
  }
}

// A fresh process over a folder: nothing it read before is remembered.
export async function openVault(folder: string): Promise<Vault> {
  vi.resetModules()
  world.profile = folder
  world.handlers = new Map()
  const { VAULT: vault } = await import('../../../src/App/MainProcess/Vault/vault')
  // Loaded with the lender, so both hold the same error classes.
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const routes: Route[] = vault.routes
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, routes, (): void => undefined)
  const answerOf = (channel: string, request: unknown): Promise<unknown> =>
    outcomeOf(world.handlers.get(channel)?.({}, request))
  return {
    folder,
    keyFile: join(folder, 'vault.key'),
    keychain: world.keychain,
    key: () => keyOr(() => vault.key()),
    existingKey: () => keyOr(() => vault.existingKey()),
    seal: async (plaintext, bound): Promise<Box | Refusal> => {
      const sealed = await answerOf('vault:encrypt', { plaintext, aad: bound })
      return (isRefusal(sealed) ? sealed : boxOf(sealed)) as Box | Refusal
    },
    open: (box, bound) => answerOf('vault:decrypt', { box: keptBox(box), aad: bound })
  }
}

export function resetKeychain(): void {
  Object.assign(world.keychain, { isAvailable: true, isLocked: false })
}
