import { AddressService } from '../../../../src/Modules/Sharing/Application/AddressService'
import { IdentityStoreService } from '../../../../src/Modules/Sharing/Application/IdentityStoreService'
import type { Desktop } from '../../../../src/Modules/Sharing/Application/Ports/Desktop'
import type { Kept } from '../../../../src/Modules/Sharing/Application/Ports/IdentityFiles'
import type { ShareFiles } from '../../../../src/Modules/Sharing/Application/Ports/ShareFiles'
import { RotationService } from '../../../../src/Modules/Sharing/Application/RotationService'
import { TrustStoreService } from '../../../../src/Modules/Sharing/Application/TrustStoreService'
import type { KeptIdentity } from '../../../../src/Modules/Sharing/Domain/Identity/KeptIdentity'
import type { TrustedKey } from '../../../../src/Modules/Sharing/Domain/Trust/TrustedKey'
import { identityCrypto } from '../../../../src/Modules/Sharing/Infrastructure/Identity/identityCrypto'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'

export const WRAPPED = 'keychain:'
export const NOW = 1_700_000_000_000

// Everything the services reach, held in memory.
export interface World {
  hasKeychain: boolean
  isLocked: boolean
  privateHalf: Kept<Uint8Array>
  publicHalf: Kept<string>
  retired: Uint8Array | null
  trusted: TrustedKey[]
  changes: number
  made: number
  // What the open and save dialogs answer, and what they were shown.
  picked: string | null
  saved: string | null
  readonly shown: object[]
  clipboard: string
  // What the person answers when asked to confirm, and what they were asked.
  isConfirming: boolean
  readonly confirmed: object[]
  readonly readable: Set<string>
  // Files by path.
  readonly texts: Map<string, string>
}

export function newWorld(): World {
  return {
    hasKeychain: true,
    isLocked: false,
    privateHalf: 'absent',
    publicHalf: 'absent',
    retired: null,
    trusted: [],
    changes: 0,
    made: 0,
    picked: null,
    saved: null,
    shown: [],
    clipboard: '',
    isConfirming: true,
    confirmed: [],
    readable: new Set(),
    texts: new Map()
  }
}

const textOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString()

function unwrappedText(world: World, wrapped: Uint8Array): string {
  const text = textOf(wrapped)
  if (world.isLocked || !text.startsWith(WRAPPED)) throw new Error('locked')
  return text.slice(WRAPPED.length)
}

export function storeOver(world: World): IdentityStoreService {
  return new IdentityStoreService({
    keychain: {
      isAvailable: () => world.hasKeychain,
      wrap: (text) => Buffer.from(WRAPPED + text),
      unwrap: (wrapped) => unwrappedText(world, wrapped)
    },
    files: filesOver(world),
    crypto: {
      ...identityCrypto,
      newKeys: (): KeptIdentity => {
        Object.assign(world, { made: world.made + 1 })
        return newIdentityKeys()
      }
    },
    announceChange: (): void => {
      Object.assign(world, { changes: world.changes + 1 })
    }
  })
}

function filesOver(world: World): ConstructorParameters<typeof IdentityStoreService>[0]['files'] {
  return {
    privateBytes: () => Promise.resolve(world.privateHalf),
    publicText: () => Promise.resolve(world.publicHalf),
    keep: (privateBytes, publicText): Promise<void> => {
      Object.assign(world, {
        privateHalf: { content: privateBytes },
        publicHalf: { content: publicText }
      })
      return Promise.resolve()
    },
    retiredBytes: () => Promise.resolve(world.retired),
    keepRetired: (bytes): Promise<void> => {
      Object.assign(world, { retired: bytes })
      return Promise.resolve()
    },
    removeRetired: (): Promise<void> => {
      Object.assign(world, { retired: null })
      return Promise.resolve()
    }
  }
}

export function rotationOver(world: World, store = storeOver(world)): RotationService {
  return new RotationService({ store, crypto: identityCrypto, files: filesOver(world) })
}

const trustFileOver = (world: World): ConstructorParameters<typeof TrustStoreService>[0] => ({
  keys: () => Promise.resolve(world.trusted),
  keep: (keys): Promise<void> => {
    Object.assign(world, { trusted: [...keys] })
    return Promise.resolve()
  }
})

export function trustOver(world: World): TrustStoreService {
  return new TrustStoreService(trustFileOver(world), () => NOW)
}

const isAddress = (email: unknown): boolean => typeof email === 'string' && /^\S+@\S+$/.test(email)

export const addresses = {
  isValid: isAddress,
  normalizedEmail: (email: unknown): string => (typeof email === 'string' ? email.trim() : '')
}

export function addressesOver(world: World): AddressService {
  return new AddressService(trustFileOver(world), addresses)
}

export function desktopOver(world: World): Desktop {
  return {
    pickFile: (kind): Promise<string | null> => {
      world.shown.push(kind)
      return Promise.resolve(world.picked)
    },
    saveFile: (kind): Promise<string | null> => {
      world.shown.push(kind)
      return Promise.resolve(world.saved)
    },
    clipboardText: () => Promise.resolve(world.clipboard),
    copyText: (text): Promise<void> => {
      Object.assign(world, { clipboard: text })
      return Promise.resolve()
    },
    canRead: (path) => typeof path === 'string' && world.readable.has(path),
    isConfirmed: (question): Promise<boolean> => {
      world.confirmed.push(question)
      return Promise.resolve(world.isConfirming)
    }
  }
}

const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

function jsonOf(text: string | undefined): unknown {
  try {
    return text === undefined ? undefined : JSON.parse(text)
  } catch {
    return undefined
  }
}

export function shareFilesOver(world: World): ShareFiles {
  return {
    jsonAt: (path) => Promise.resolve(jsonOf(world.texts.get(path))),
    textAt: (path) => Promise.resolve(world.texts.get(path) ?? null),
    keepText: (path, text): Promise<void> => {
      world.texts.set(path, text)
      return Promise.resolve()
    },
    keepBeside: (picked, name, text): Promise<string> => {
      const path = `${picked.slice(0, picked.lastIndexOf('/'))}/${name}`
      world.texts.set(path, text)
      return Promise.resolve(path)
    },
    nameOf
  }
}

export const translate = (key: string, count?: number): string =>
  count === undefined ? `t:${key}` : `t:${key}:${String(count)}`

// A key of someone else, as the trust store holds it.
export function trustedPeer(label: string): { identity: KeptIdentity; entry: TrustedKey } {
  const identity = newIdentityKeys()
  const { sign, box, fingerprint } = identity.pub
  return { identity, entry: { fingerprint, label, sign, box, addedAt: 1 } }
}
