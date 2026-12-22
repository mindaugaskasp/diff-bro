import type { Keychain } from './Ports/Keychain'
import type { KeyCodec } from './Ports/KeyCodec'
import type { KeyFile } from './Ports/KeyFile'

export interface KeyPorts {
  readonly keychain: Keychain
  readonly file: KeyFile
  readonly codec: KeyCodec
}
