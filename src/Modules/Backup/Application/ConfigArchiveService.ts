import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { KdfCost, KeyDeriver } from '../../../Shared/Ports/KeyDeriver'
import { CONFIG_FORMAT } from '../Domain/configFormat'
import { fieldOf } from '../Domain/fieldOf'
import type { ArchiveCipher } from './Ports/ArchiveCipher'

export type ArchiveError = 'not-a-config-file' | 'wrong-passphrase'

interface Envelope {
  readonly cost: KdfCost
  readonly salt: Buffer
  readonly iv: Buffer
  readonly tag: Buffer
  readonly ciphertext: Buffer
}

type Parts = Omit<Envelope, 'cost'>
type LooseParts = { readonly [TPart in keyof Parts]: Buffer | null }

function bytesOf(parsed: unknown, part: string): Buffer | null {
  const text = fieldOf(parsed, part)
  return typeof text === 'string' ? Buffer.from(text, 'base64') : null
}

function isWhole(parts: LooseParts): parts is Parts {
  return Object.values(parts).every((bytes) => bytes !== null)
}

const base64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64')

function parsedEnvelope(blob: string): unknown {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(blob, 'base64').toString('utf8'))
    return parsed
  } catch {
    return null
  }
}

// A configuration backup: identity keys, trusted keys, snippets and settings
// under AES-256-GCM, keyed by a passphrase through scrypt. A personal backup,
// so it is neither signed nor given a lifetime.
export class ConfigArchiveService {
  public constructor(
    private readonly keyDeriver: KeyDeriver,
    private readonly cipher: ArchiveCipher
  ) {}

  public async seal(bundle: unknown, passphrase: string): Promise<string> {
    const salt = this.cipher.freshSalt()
    const cost = this.keyDeriver.pinnedCost
    const key = await this.keyDeriver.deriveKey(passphrase, salt, cost)
    const sealed = this.cipher.seal(key, Buffer.from(JSON.stringify(bundle)))
    const envelope = {
      format: CONFIG_FORMAT,
      kdf: cost,
      salt: base64(salt),
      iv: base64(sealed.iv),
      tag: base64(sealed.tag),
      ciphertext: base64(sealed.ciphertext)
    }
    return Buffer.from(JSON.stringify(envelope)).toString('base64')
  }

  public async open(blob: string, passphrase: string): Promise<Result<unknown, ArchiveError>> {
    const envelope = this.envelopeOf(parsedEnvelope(blob))
    if (!envelope) return err('not-a-config-file')
    try {
      const key = await this.keyDeriver.deriveKey(passphrase, envelope.salt, envelope.cost)
      const plain = Buffer.from(this.cipher.open(key, envelope)).toString('utf8')
      const bundle: unknown = JSON.parse(plain)
      return ok(bundle)
    } catch {
      return err('wrong-passphrase')
    }
  }

  // Null for anything that is not this format, whole. The recorded cost is
  // bounded before a key is derived at it: a hostile archive must not choose
  // how much memory that takes.
  private envelopeOf(parsed: unknown): Envelope | null {
    if (fieldOf(parsed, 'format') !== CONFIG_FORMAT) return null
    const cost = this.keyDeriver.costFrom(fieldOf(parsed, 'kdf'))
    const parts = {
      salt: bytesOf(parsed, 'salt'),
      iv: bytesOf(parsed, 'iv'),
      tag: bytesOf(parsed, 'tag'),
      ciphertext: bytesOf(parsed, 'ciphertext')
    }
    return cost !== null && isWhole(parts) ? { cost, ...parts } : null
  }
}
