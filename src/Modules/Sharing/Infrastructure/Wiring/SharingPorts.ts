import type { Addresses } from '../../Application/Ports/Addresses'
import type { Archive } from '../../Application/Ports/Archive'
import type { Desktop } from '../../Application/Ports/Desktop'
import type { Keychain } from '../../Application/Ports/Keychain'

export interface SharingPorts {
  // A file of the storage folder, by name.
  readonly fileAt: (name: string) => string
  readonly keychain: Keychain
  readonly desktop: Desktop
  // The Mail module's rules for an address.
  readonly addresses: Addresses
  // The Backup module's configuration archive.
  readonly archive: Archive
  readonly translate: (key: string, count?: number) => string
}
