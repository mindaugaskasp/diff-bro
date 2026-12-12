// The one file that knows where the vault key lives: how it is made, kept and
// read, and the two channels that seal and open with it. The suite beside it
// is frozen through the conversion; only these bindings move.
//
// The OS keychain is a stand-in that wraps a text reversibly, so a wrapped key
// file can be told from a plain one.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import { type Box, boxOf, keptBox } from './cryptSubject'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: readonly unknown[]) => unknown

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
  ipcMain: {
    on: (): void => undefined,
    handle: (channel: string, listener: Listener): void => {
      world.handlers.set(channel, listener)
    }
  },
  safeStorage: {
    isEncryptionAvailable: (): boolean => world.keychain.isAvailable,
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

const refusalOf = (fault: unknown): Refusal => ({
  refusal: fault instanceof Error ? fault.message : String(fault)
})

// An answer, read by meaning: what it told, or why it refused.
function outcomeOf(answer: unknown): unknown {
  if (typeof answer !== 'object' || answer === null) return answer
  const told = answer as Fields
  return 'error' in told ? { refusal: told['error'] } : boxOf(told)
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
  const legacy = (await import('../../../src/main/vault.js')) as Record<string, unknown>
  ;(legacy['registerVaultIpc'] as () => void)()
  const answerOf = async (channel: string, ...given: readonly unknown[]): Promise<unknown> =>
    outcomeOf(await world.handlers.get(channel)?.({}, ...given))
  return {
    folder,
    keyFile: join(folder, 'vault.key'),
    keychain: world.keychain,
    key: () => keyOr(legacy['getVaultKey']),
    existingKey: () => keyOr(legacy['readExistingVaultKey']),
    seal: async (plaintext, bound) =>
      (await answerOf('vault:encrypt', plaintext, bound)) as Box | Refusal,
    open: (box, bound) => answerOf('vault:decrypt', keptBox(box), bound)
  }
}

export function resetKeychain(): void {
  Object.assign(world.keychain, { isAvailable: true, isLocked: false })
}
