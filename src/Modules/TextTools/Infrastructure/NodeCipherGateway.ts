import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import type { CbcInput, SealedText, TextCipher } from '../Application/Ports/TextCipher'

const SALT_BYTES = 16
const GCM_IV_BYTES = 12

export class NodeCipherGateway implements TextCipher {
  public freshSalt(): Uint8Array {
    return randomBytes(SALT_BYTES)
  }

  public seal(key: Uint8Array, plaintext: string): SealedText {
    const nonce = randomBytes(GCM_IV_BYTES)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
    return { iv: nonce, ciphertext, tag: cipher.getAuthTag() }
  }

  public open(key: Uint8Array, sealed: SealedText): string {
    const decipher = createDecipheriv('aes-256-gcm', key, sealed.iv)
    decipher.setAuthTag(sealed.tag)
    return Buffer.concat([decipher.update(sealed.ciphertext), decipher.final()]).toString('utf8')
  }

  public openUnauthenticated(input: CbcInput): string {
    const decipher = createDecipheriv('aes-256-cbc', input.key, input.iv)
    return Buffer.concat([decipher.update(input.ciphertext), decipher.final()]).toString('utf8')
  }
}
