import type { IdentityCrypto } from './Ports/IdentityCrypto'
import type { IdentityFiles } from './Ports/IdentityFiles'
import type { Keychain } from './Ports/Keychain'

export interface IdentityPorts {
  readonly keychain: Keychain
  readonly files: IdentityFiles
  readonly crypto: IdentityCrypto
  // Network sharing holds the key it started with, and restarts on this.
  readonly announceChange: () => void
}
