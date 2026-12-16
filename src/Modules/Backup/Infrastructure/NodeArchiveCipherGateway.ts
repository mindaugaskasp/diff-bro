import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import type { ArchiveCipher, SealedBytes } from '../Application/Ports/ArchiveCipher'

const SALT_BYTES = 16
const IV_BYTES = 12
const TAG_BYTES = 16

export class NodeArchiveCipherGateway implements ArchiveCipher {
  public freshSalt(): Uint8Array {
    return randomBytes(SALT_BYTES)
  }

  public seal(key: Uint8Array, plaintext: Uint8Array): SealedBytes {
    const nonce = randomBytes(IV_BYTES)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
    return { iv: nonce, tag: cipher.getAuthTag(), ciphertext }
  }

  public open(key: Uint8Array, sealed: SealedBytes): Uint8Array {
    const decipher = createDecipheriv('aes-256-gcm', key, sealed.iv, { authTagLength: TAG_BYTES })
    decipher.setAuthTag(sealed.tag)
    return Buffer.concat([decipher.update(sealed.ciphertext), decipher.final()])
  }
}
