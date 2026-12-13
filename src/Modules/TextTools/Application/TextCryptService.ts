import type { TextCryptEnvelope } from '../Contract/TextCryptEnvelopeSchema'
import { TextCryptError, type TextCryptErrorCode } from '../Domain/TextCrypt/TextCryptError'
import { envelopeOf } from './envelopeOf'
import { keyMaterialBytes } from './keyMaterialBytes'
import type { KeyDeriver } from '../../../Shared/Ports/KeyDeriver'
import type { SealedText, TextCipher } from './Ports/TextCipher'

export interface RawKeyRequest {
  readonly ciphertext: string
  readonly key: string
  readonly iv: string
}

const KEY_BYTES = 32
const BLOCK_BYTES = 16

const base64Of = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64')
const bytesOf = (base64: string): Uint8Array => Buffer.from(base64, 'base64')

function sealedIn(envelope: TextCryptEnvelope): SealedText {
  return {
    iv: bytesOf(envelope.iv),
    ciphertext: bytesOf(envelope.ciphertext),
    tag: bytesOf(envelope.tag)
  }
}

function sizedBytes(text: string, size: number, refusal: TextCryptErrorCode): Uint8Array {
  const bytes = keyMaterialBytes(text)
  if (bytes?.length !== size) throw new TextCryptError(refusal)
  return bytes
}

function wholeBlocks(text: string): Uint8Array {
  const bytes = keyMaterialBytes(text)
  if (!bytes || bytes.length % BLOCK_BYTES !== 0) throw new TextCryptError('bad-ciphertext')
  return bytes
}

// The Tools ▸ Encrypt / Decrypt Text scratch tool: a passphrase, a self-describing
// blob, nothing kept.
export class TextCryptService {
  public constructor(
    private readonly keys: KeyDeriver,
    private readonly cipher: TextCipher
  ) {}

  public async encrypt(plaintext: string, passphrase: string): Promise<string> {
    const salt = this.cipher.freshSalt()
    const key = await this.keys.deriveKey(passphrase, salt, this.keys.pinnedCost)
    const sealed = this.cipher.seal(key, plaintext)
    const envelope: TextCryptEnvelope = {
      format: 'diffbro-textcrypt/1',
      algo: 'aes-256-gcm',
      kdf: this.keys.pinnedCost,
      salt: base64Of(salt),
      iv: base64Of(sealed.iv),
      ciphertext: base64Of(sealed.ciphertext),
      tag: base64Of(sealed.tag)
    }
    return Buffer.from(JSON.stringify(envelope)).toString('base64')
  }

  // Throws a TextCryptError that never tells a wrong passphrase from damage.
  public async decrypt(blob: string, passphrase: string): Promise<string> {
    const envelope = envelopeOf(blob)
    const cost = envelope && this.keys.costFrom(envelope.kdf)
    if (!envelope || !cost) throw new TextCryptError('invalid-blob')
    try {
      const key = await this.keys.deriveKey(passphrase, bytesOf(envelope.salt), cost)
      return this.cipher.open(key, sealedIn(envelope))
    } catch {
      throw new TextCryptError('wrong-passphrase')
    }
  }

  // For a payload encrypted elsewhere: no passphrase and no key derivation. A
  // decrypt that succeeds does not prove the ciphertext is intact.
  public decryptRaw(request: RawKeyRequest): string {
    const key = sizedBytes(request.key, KEY_BYTES, 'bad-key')
    const vector = sizedBytes(request.iv, BLOCK_BYTES, 'bad-iv')
    const ciphertext = wholeBlocks(request.ciphertext)
    try {
      return this.cipher.openUnauthenticated({ key, iv: vector, ciphertext })
    } catch {
      throw new TextCryptError('decrypt-failed')
    }
  }
}
