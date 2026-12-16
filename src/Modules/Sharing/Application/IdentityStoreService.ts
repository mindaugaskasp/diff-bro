import { IdentityUnavailableError } from '../Domain/Identity/IdentityUnavailableError'
import { KEY_FORMAT } from '../Domain/PublicKey/keyFormat'
import type { KeptIdentity } from '../Domain/Identity/KeptIdentity'
import type { IdentityCrypto } from './Ports/IdentityCrypto'
import type { IdentityFiles, Kept } from './Ports/IdentityFiles'
import type { Keychain } from './Ports/Keychain'
import { secretText } from './secretText'

export interface IdentityPorts {
  readonly keychain: Keychain
  readonly files: IdentityFiles
  readonly crypto: IdentityCrypto
  // Network sharing holds the key it started with, and restarts on this.
  readonly announceChange: () => void
}

const isAbsent = (kept: Kept<unknown>): boolean => kept === 'absent'

// This machine's identity: two keypairs, the private halves wrapped by the OS
// keychain. One that is present but will not load is said, never made again:
// that would silently rotate the public key and break every peer.
export class IdentityStoreService {
  public constructor(private readonly ports: IdentityPorts) {}

  public async identity(): Promise<KeptIdentity> {
    const { files } = this.ports
    const [privateHalf, publicHalf] = await Promise.all([files.privateBytes(), files.publicText()])
    // Only both halves missing is a first run.
    if (isAbsent(privateHalf) && isAbsent(publicHalf)) return this.made()
    if (typeof privateHalf === 'string' || typeof publicHalf === 'string') {
      throw new IdentityUnavailableError()
    }
    return this.upgradedIdentity(this.decodedIdentity(privateHalf.content, publicHalf.content))
  }

  public async keep(identity: KeptIdentity): Promise<void> {
    const sealed = secretText.wrapped(this.ports, JSON.stringify(identity.priv))
    await this.ports.files.keep(sealed, JSON.stringify(identity.pub, null, 2))
    this.ports.announceChange()
  }

  // Keys this machine rotated away from. They open and nothing else.
  public async retiredKeys(): Promise<KeptIdentity[]> {
    const kept = await this.ports.files.retiredBytes()
    if (kept === null) return []
    try {
      const entries: unknown = JSON.parse(secretText.unwrapped(this.ports, kept) ?? '[]')
      return Array.isArray(entries) ? entries.filter(isOpeningKey) : []
    } catch {
      return []
    }
  }

  public async keepRetired(retired: readonly KeptIdentity[]): Promise<void> {
    await this.ports.files.keepRetired(secretText.wrapped(this.ports, JSON.stringify(retired)))
  }

  private async made(): Promise<KeptIdentity> {
    const identity = this.ports.crypto.newKeys()
    await this.keep(identity)
    return identity
  }

  private decodedIdentity(privateHalf: Uint8Array, publicHalf: string): KeptIdentity {
    try {
      const secret = secretText.unwrapped(this.ports, privateHalf)
      if (secret === null) throw new IdentityUnavailableError()
      const priv: unknown = JSON.parse(secret)
      const pub: unknown = JSON.parse(publicHalf)
      const identity = { priv, pub }
      if (!isIdentityShaped(identity)) throw new IdentityUnavailableError()
      return identity
    } catch {
      throw new IdentityUnavailableError()
    }
  }

  // The public keys are taken from the private ones, so an identity.pub edited
  // by hand cannot hand out someone else's. An older-format identity is brought
  // to the current format and a 128-bit fingerprint; its name and record are kept.
  private async upgradedIdentity(identity: KeptIdentity): Promise<KeptIdentity> {
    const { sign, box } = this.derivedHalves(identity.priv)
    const fingerprint = this.ports.crypto.fingerprintOf(sign, box)
    const pub = { ...identity.pub, format: KEY_FORMAT, sign, box, fingerprint }
    if (isSamePublicHalf(identity.pub, pub)) return identity
    const current = { priv: identity.priv, pub }
    await this.keep(current)
    return current
  }

  private derivedHalves(priv: KeptIdentity['priv']): { sign: string; box: string } {
    try {
      return this.ports.crypto.publicHalvesOf(priv)
    } catch {
      throw new IdentityUnavailableError()
    }
  }
}

const isSamePublicHalf = (kept: KeptIdentity['pub'], derived: KeptIdentity['pub']): boolean =>
  (['format', 'sign', 'box', 'fingerprint'] as const).every((name) => kept[name] === derived[name])

function isOpeningKey(entry: unknown): entry is KeptIdentity {
  const field = (half: string, name: string): unknown =>
    Reflect.get(Object(Reflect.get(Object(entry), half)), name)
  return Boolean(field('priv', 'box')) && Boolean(field('pub', 'fingerprint'))
}

const hasKeyPair = (half: unknown): boolean =>
  ['sign', 'box'].every((name) => typeof Reflect.get(Object(half), name) === 'string')

// Both halves hold a signing key and an agreement key, as text.
function isIdentityShaped(identity: { priv: unknown; pub: unknown }): identity is KeptIdentity {
  return hasKeyPair(identity.priv) && hasKeyPair(identity.pub)
}
