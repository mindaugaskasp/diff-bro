import type { KeyMaterial } from '../../../Shared/Kernel/KeyMaterial'
import { VaultKeyUnavailableError } from '../Domain/VaultKeyUnavailableError'
import type { KeyCodec } from './Ports/KeyCodec'
import type { KeyFile } from './Ports/KeyFile'
import type { Keychain } from './Ports/Keychain'

const PLAIN_PREFIX = 'plain:'

export interface KeyPorts {
  readonly keychain: Keychain
  readonly file: KeyFile
  readonly codec: KeyCodec
}

// The vault's one key. The OS keychain protects it at rest; where there is
// none, it is kept as it is and marked plain. It never leaves main.
export class VaultKeyService {
  private pending: Promise<KeyMaterial> | null = null

  public constructor(private readonly ports: KeyPorts) {}

  // A refusal is never remembered, so a keychain unlocked later is enough.
  public key(): Promise<KeyMaterial> {
    this.pending ??= this.found(true).catch((fault: unknown) => {
      this.pending = null
      throw fault
    })
    return this.pending
  }

  // For a second process: it must never make a key the app has not.
  public existingKey(): Promise<KeyMaterial> {
    return this.found(false)
  }

  private async found(canMake: boolean): Promise<KeyMaterial> {
    const kept = await this.ports.file.bytes()
    if (kept === 'absent' && canMake) return this.made()
    if (typeof kept === 'string') throw new VaultKeyUnavailableError()
    const { codec } = this.ports
    const text = codec.utf8(kept)
    return text.startsWith(PLAIN_PREFIX)
      ? this.plainKey(text.slice(PLAIN_PREFIX.length))
      : this.unwrappedKey(kept)
  }

  private async made(): Promise<KeyMaterial> {
    const { keychain, file, codec } = this.ports
    const key = codec.fresh()
    const text = codec.text(key)
    const kept = keychain.isAvailable() ? keychain.wrap(text) : codec.utf8Bytes(PLAIN_PREFIX + text)
    await file.keep(kept)
    return key
  }

  // A plain key while the keychain works was moved in or planted: refused,
  // rather than adopting a key an attacker may know.
  private plainKey(text: string): KeyMaterial {
    if (this.ports.keychain.isAvailable()) throw new VaultKeyUnavailableError()
    return this.ports.codec.fromText(text)
  }

  // Present but not unwrapping: said, never overwritten.
  private unwrappedKey(kept: Uint8Array): KeyMaterial {
    try {
      return this.ports.codec.fromText(this.ports.keychain.unwrap(kept))
    } catch {
      throw new VaultKeyUnavailableError()
    }
  }
}
