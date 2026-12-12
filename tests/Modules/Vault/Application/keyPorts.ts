import type { KeyCodec } from '../../../../src/Modules/Vault/Application/Ports/KeyCodec'
import type { KeyPorts } from '../../../../src/Modules/Vault/Application/VaultKeyService'
import { keyCodec } from '../../../../src/Modules/Vault/Infrastructure/keyCodec'

export interface KeyWorld {
  hasKeychain: boolean
  isLocked: boolean
  // What the key file holds: bytes, or why there are none.
  kept: Uint8Array | 'absent' | 'unreadable'
  // How many keys were made.
  made: number
}

export const WRAPPED = 'wrapped:'

const codec: KeyCodec = keyCodec

// A keychain that marks what it wrapped, and a key file held in memory.
export function keyPortsOver(world: KeyWorld): KeyPorts {
  return {
    keychain: {
      isAvailable: () => world.hasKeychain,
      wrap: (text) => codec.utf8Bytes(WRAPPED + text),
      unwrap: (wrapped): string => {
        const text = codec.utf8(wrapped)
        if (world.isLocked || !text.startsWith(WRAPPED)) throw new Error('locked')
        return text.slice(WRAPPED.length)
      }
    },
    file: {
      bytes: () => Promise.resolve(world.kept),
      keep: (bytes): Promise<void> => {
        Object.assign(world, { kept: bytes })
        return Promise.resolve()
      }
    },
    codec: {
      ...codec,
      fresh: (): ReturnType<KeyCodec['fresh']> => {
        Object.assign(world, { made: world.made + 1 })
        return codec.fresh()
      }
    }
  }
}

export function newKeyWorld(): KeyWorld {
  return { hasKeychain: true, isLocked: false, kept: 'absent', made: 0 }
}
