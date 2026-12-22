// The one file that knows where Sharing is served: this machine's identity
// and its retired keys, the trust store, and every channel a window shares,
// imports and exchanges keys through. The suites beside it are frozen through
// the conversion; only these bindings move.
//
// Electron's dialogs, clipboard and keychain are stand-ins; the profile is a
// folder made for each case. The configuration archive is the Backup
// module's, so it is a stand-in that records what it was handed.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import type { Route } from '../../../src/Shared/Ipc/route'
import type { Identity } from './sealingSubject'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: readonly unknown[]) => unknown

export interface Script {
  // The OS keychain: gone, or present and refusing to unwrap.
  hasKeychain: boolean
  isKeychainLocked: boolean
  // What the open and save dialogs answer: a path, or null when closed.
  openPath: string | null
  savePath: string | null
  // What each dialog was shown with.
  readonly dialogs: Fields[]
  clipboardText: string
  // Paths a window was allowed to read: a dropped or picked file.
  readonly readable: Set<string>
  // The archive the Backup module seals and opens.
  readonly sealedConfigs: { bundle: Fields; passphrase: string }[]
  opensTo: Fields
  readonly zipped: { target: string; blob: unknown }[]
  // How many times the identity was written.
  identityChanges: number
}

interface World {
  profile: string
  script: Script
  handlers: Map<string, Listener>
}

const newScript = (): Script => ({
  hasKeychain: true,
  isKeychainLocked: false,
  openPath: null,
  savePath: null,
  dialogs: [],
  clipboardText: '',
  readable: new Set(),
  sealedConfigs: [],
  opensTo: { ok: false, error: 'wrong-passphrase' },
  zipped: [],
  identityChanges: 0
})

const world: World = { profile: '', script: newScript(), handlers: new Map() }

// How the stand-in keychain marks what it wrapped.
export const WRAPPED_PREFIX = 'keychain:'

function pickedAnswer(path: string | null, field: 'filePaths' | 'filePath'): Fields {
  if (path === null) return { canceled: true, filePaths: [] }
  return { canceled: false, [field]: field === 'filePaths' ? [path] : path }
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/nowhere')
  },
  shell: {},
  ipcMain: {
    on: (): void => undefined,
    handle: (channel: string, listener: Listener): void => {
      world.handlers.set(channel, listener)
    }
  },
  dialog: {
    showOpenDialog: (options: Fields): Promise<Fields> => {
      world.script.dialogs.push(options)
      return Promise.resolve(pickedAnswer(world.script.openPath, 'filePaths'))
    },
    // The person says yes to main's own question before a key is trusted.
    showMessageBox: (): Promise<Fields> => Promise.resolve({ response: 0 }),
    showSaveDialog: (options: Fields): Promise<Fields> => {
      world.script.dialogs.push(options)
      return Promise.resolve(pickedAnswer(world.script.savePath, 'filePath'))
    }
  },
  clipboard: {
    ['readText']: (): string => world.script.clipboardText,
    ['writeText']: (text: string): void => {
      world.script.clipboardText = text
    }
  },
  safeStorage: {
    isEncryptionAvailable: (): boolean => world.script.hasKeychain,
    ['getSelectedStorageBackend']: (): string => 'gnome_libsecret',
    encryptString: (text: string): Buffer =>
      Buffer.from(WRAPPED_PREFIX + Buffer.from(text).toString('hex')),
    decryptString: (wrapped: Buffer): string => {
      const text = wrapped.toString()
      if (world.script.isKeychainLocked || !text.startsWith(WRAPPED_PREFIX))
        throw new Error('locked')
      return Buffer.from(text.slice(WRAPPED_PREFIX.length), 'hex').toString()
    }
  }
}))

// The read gate is the Comparison module's: here a path is readable when the
// case says a window was handed it.
vi.mock('../../../src/App/MainProcess/Comparison/comparison', () => ({
  COMPARISON: {
    mayReadPath: (path: unknown): boolean =>
      typeof path === 'string' && world.script.readable.has(path)
  }
}))

// A legacy answer, read by meaning: what it told or why it refused.
function outcomeOf(answer: unknown): unknown {
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) return answer
  const told = answer as Fields
  const kept = Object.entries(told).filter(([name]) => name !== 'ok' && name !== 'error')
  const refusal = told['error']
  return { ...Object.fromEntries(kept), ...(refusal === undefined ? {} : { refusal }) }
}

// Why a channel refused: the code, beside whoever it names; or that the
// person closed the dialog.
function refusalOf(refusal: unknown): Fields {
  const { code, ...who } = typeof refusal === 'object' ? (refusal as Fields) : { code: refusal }
  return code === 'cancelled' ? { isCancelled: true } : { ...who, refusal: code }
}

// A channel's answer, read by meaning.
function toldBy(answer: unknown): unknown {
  const { ok: isTold, ['value']: told, error } = answer as Fields
  if (isTold !== true) return refusalOf(error)
  const isFields = typeof told === 'object' && told !== null && !Array.isArray(told)
  return isFields ? { ...told } : told
}

interface TrustedRow {
  readonly fingerprint: string
  readonly label: string
  readonly email: string | null
}

// One running app over a profile folder.
export interface Sharing {
  readonly profile: string
  readonly script: Script
  // Files of the profile, by name.
  readonly fileAt: (name: string) => string
  // ── this machine's identity ──
  readonly identity: () => Promise<Identity | { refusal: string }>
  // Every key this machine can open with: the current one, then the retired.
  readonly decryptionIdentities: () => Promise<Identity[]>
  readonly fingerprint: () => Promise<unknown>
  readonly label: () => Promise<unknown>
  readonly rotate: () => Promise<Fields>
  readonly retiredCount: () => Promise<unknown>
  readonly destroyRetired: () => Promise<Fields>
  // ── this machine's public key, handed out ──
  readonly exportKey: (label?: unknown) => Promise<Fields>
  readonly copyKey: (label?: unknown) => Promise<Fields>
  readonly keyFileName: (label: string, fingerprint: string) => string
  // ── keys of others ──
  readonly pickKeyFile: () => Promise<Fields>
  readonly readKeyFile: (path: unknown) => Promise<Fields>
  readonly peekClipboardKey: () => Promise<Fields>
  readonly trustKey: (key: unknown, label: unknown) => Promise<Fields>
  readonly trustedRows: () => Promise<TrustedRow[]>
  readonly trustStore: () => Promise<Fields[]>
  readonly renameTrusted: (fingerprint: unknown, label: unknown) => Promise<Fields>
  readonly setTrustedEmail: (fingerprint: unknown, email: unknown) => Promise<Fields>
  readonly removeTrusted: (fingerprint: unknown) => Promise<Fields>
  // Addresses for some keys, in the order asked, or why there are none.
  readonly addressesFor: (fingerprints: unknown) => Promise<Fields>
  // Who vouches for a key by a rotation record: a trusted key's name, or null.
  readonly vouchedBy: (key: unknown) => Promise<unknown>
  // ── sealed diffs ──
  readonly exportDiff: (entry: unknown, fingerprints: unknown) => Promise<Fields>
  readonly importDiff: () => Promise<Fields>
  readonly importDiffAt: (path: unknown) => Promise<Fields>
  // ── the configuration archive ──
  readonly backupConfig: (bundle: unknown, passphrase: unknown) => Promise<Fields>
  readonly backupConfigTo: (
    ...given: [bundle: unknown, passphrase: unknown, target: unknown]
  ) => Promise<Fields>
  readonly restoreConfig: (passphrase: unknown) => Promise<Fields>
}

export function newProfile(): string {
  return mkdtempSync(join(tmpdir(), 'diffbro-sharing-'))
}

export function removeProfile(profile: string): void {
  rmSync(profile, { recursive: true, force: true })
}

type Legacy = Record<string, (...given: readonly unknown[]) => unknown>

function lendBackup(share: Legacy): void {
  share['lendBackup']?.({
    sealConfig: (bundle: Fields, passphrase: string): Promise<string> => {
      world.script.sealedConfigs.push({ bundle, passphrase })
      return Promise.resolve('sealed-config-blob')
    },
    openConfig: (): Promise<Fields> => Promise.resolve(world.script.opensTo),
    zipArchive: (target: string, blob: unknown): Fields => {
      world.script.zipped.push({ target, blob })
      return target.endsWith('.zip')
        ? { ok: true, value: target }
        : { ok: false, error: 'bad-target' }
    }
  })
}

async function refusalOr<TTold>(asked: Promise<TTold>): Promise<TTold | { refusal: string }> {
  try {
    return await asked
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

// A fresh process over a profile: nothing it read before is remembered. A
// fresh script comes with it unless the case keeps the one it has.
export async function openSharing(profile: string, kept?: Script): Promise<Sharing> {
  vi.resetModules()
  Object.assign(world, { profile, script: kept ?? newScript(), handlers: new Map() })
  const { SHARING: sharingModule } = await import('../../../src/App/MainProcess/Sharing/sharing')
  const { SHARING_LENT: sharingLent } =
    await import('../../../src/App/MainProcess/Sharing/sharingLent')
  const { BACKUP_ARCHIVE: backupArchive } =
    await import('../../../src/App/MainProcess/Backup/backupArchive')
  // Main now reaches Sharing, its legacy names and the archive's lending apart.
  const share = {
    ...sharingLent,
    sharing: sharingModule,
    lendBackup: backupArchive.lend
  } as unknown as Legacy
  const { VAULT: vault } = await import('../../../src/App/MainProcess/Vault/vault')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const sharing = share['sharing'] as unknown as {
    routes: Route[]
    voucherOf: (key: unknown) => Promise<unknown>
  }
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, sharing.routes, (): void => undefined)
  lendBackup(share)
  share['onIdentityPersisted']?.(() => {
    world.script.identityChanges += 1
  })
  const raw = async (channel: string, request: Fields = {}): Promise<unknown> =>
    toldBy(await world.handlers.get(channel)?.({}, request))
  const call = (channel: string, request: Fields = {}): Promise<Fields> =>
    raw(channel, request) as Promise<Fields>
  return {
    profile,
    script: world.script,
    fileAt: (name) => vault.fileAt(name),
    identity: () => refusalOr(share['getIdentity']?.() as Promise<Identity>),
    decryptionIdentities: () => share['decryptionIdentities']?.() as Promise<Identity[]>,
    fingerprint: () => raw('share:myFingerprint'),
    label: () => raw('share:myLabel'),
    rotate: () => call('share:rotate'),
    retiredCount: () => raw('share:retiredCount'),
    destroyRetired: () => call('share:destroyRetired'),
    exportKey: (label) => call('share:exportPublicKey', { label }),
    copyKey: (label) => call('share:copyPublicKey', { label }),
    keyFileName: (label, fingerprint) => share['keyFileBasename']?.(label, fingerprint) as string,
    pickKeyFile: () => call('share:addTrustedKey'),
    readKeyFile: (path) => call('share:readKeyFile', { path }),
    peekClipboardKey: () => call('share:peekClipboardKey'),
    trustKey: (key, label) => call('share:addTrustedKeyNamed', { key, label }),
    trustedRows: () => raw('share:listTrusted') as Promise<TrustedRow[]>,
    trustStore: () => share['readTrusted']?.() as Promise<Fields[]>,
    renameTrusted: (fingerprint, label) => call('share:renameTrusted', { fingerprint, label }),
    setTrustedEmail: (fingerprint, email) => call('share:setTrustedEmail', { fingerprint, email }),
    removeTrusted: async (fingerprint) =>
      ((await raw('share:removeTrusted', { fingerprint })) ?? {}) as Fields,
    addressesFor: async (fingerprints) =>
      outcomeOf(await share['addressesFor']?.(fingerprints)) as Fields,
    vouchedBy: (key) => sharing.voucherOf(key),
    exportDiff: (entry, fingerprints) => call('share:export', { entry, fingerprints }),
    importDiff: () => call('share:import'),
    importDiffAt: (path) => call('share:importPath', { path }),
    backupConfig: (bundle, passphrase) => call('config:backup', { bundle, passphrase }),
    backupConfigTo: (bundle, passphrase, target): Promise<Fields> => {
      if (typeof target === 'string' && target !== '') backupArchive.holdTarget(target)
      return call('config:backupTo', { bundle, passphrase, target })
    },
    restoreConfig: (passphrase) => call('config:restore', { passphrase })
  }
}
