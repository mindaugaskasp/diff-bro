import type { KeyMaterial } from '../../../Shared/Kernel/KeyMaterial'
import type { Box } from '../Domain/Box'
import type { Cipher } from './Ports/Cipher'

// Sealing and opening under the vault key, for a window that never sees it.
export class CipherService {
  public constructor(
    private readonly key: () => Promise<KeyMaterial>,
    private readonly cipher: Cipher
  ) {}

  public async seal(plaintext: string, bound: string): Promise<Box> {
    return this.cipher.seal(await this.key(), plaintext, bound)
  }

  // Null is an entry that does not open; a key that cannot be had is thrown.
  public async open(box: Box, bound: string): Promise<string | null> {
    return this.cipher.open(await this.key(), box, bound)
  }
}
