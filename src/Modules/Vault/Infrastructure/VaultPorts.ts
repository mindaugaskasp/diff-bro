import type { Desktop } from '../Application/Ports/Desktop'
import type { Keychain } from '../Application/Ports/Keychain'

export interface VaultPorts {
  // The profile folder: where the files live until the person moves them.
  readonly profile: () => string
  readonly keychain: Keychain
  readonly desktop: Desktop
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
  readonly offerBackup: () => void
}
