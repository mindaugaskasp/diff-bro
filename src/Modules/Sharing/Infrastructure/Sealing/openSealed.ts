import { createPublicKey, verify } from 'node:crypto'
import { isShareShaped } from '../../Domain/Sealing/isShareShaped'
import type { SealedFile } from '../../Domain/Sealing/SealedFile'
import { ttlRefusal } from '../../Domain/Expiry/ttlRefusal'
import { fingerprintOf } from '../PublicKey/fingerprintOf'
import { audienceOf } from './audienceOf'
import type { Opened } from './Opened'
import { type Envelope, openedEnvelope } from './openedEnvelope'
import { sealBindings } from './sealBindings'
import type { Reader } from './Reader'

export interface TrustedSigner {
  readonly fingerprint?: unknown
  readonly label?: unknown
  readonly sign?: unknown
  readonly box?: unknown
}

const refusalOf = (error: string, told: { from?: string; signer?: string } = {}): Opened => ({
  error,
  ...told
})

const labelOf = (trusted: TrustedSigner): string => String(trusted.label)

function envelopeOf(file: SealedFile, reader: Reader, audience: string): Envelope | null {
  const mine = file.keys.find(
    (wrapped) => Reflect.get(Object(wrapped), 'to') === reader.pub.fingerprint
  )
  if (!mine || !file.to.includes(reader.pub.fingerprint)) return null
  return openedEnvelope(file, reader, { mine, audience })
}

// A trust store entry is untrusted input: it can be edited by hand. A key
// that will not parse is a verdict about the entry, never an exception.
function signatureRefusal(
  envelope: Envelope,
  audience: string,
  trusted: TrustedSigner
): Opened | null {
  const payload = Buffer.from(String(envelope.payload), 'base64')
  try {
    const key = createPublicKey(String(trusted.sign))
    const signature = Buffer.from(String(envelope.signature), 'base64')
    const isSigned = verify(null, sealBindings.signedBytes(payload, audience), key, signature)
    return isSigned ? null : refusalOf('bad-signature', { from: labelOf(trusted) })
  } catch {
    return refusalOf('bad-trusted-key', { from: labelOf(trusted) })
  }
}

function entryOf(envelope: Envelope, trusted: TrustedSigner, now: number): Opened {
  const from = labelOf(trusted)
  try {
    const entry: unknown = JSON.parse(Buffer.from(String(envelope.payload), 'base64').toString())
    const ttl = ttlRefusal(entry, now)
    return ttl
      ? refusalOf(ttl, { from })
      : { ok: true, entry, from, signer: String(trusted.fingerprint) }
  } catch {
    return refusalOf('not-a-share-file')
  }
}

// A stored fingerprint is a claim: it vouches only for the keys it is computed from.
function isComputedFromKeys(trusted: TrustedSigner): boolean {
  try {
    return fingerprintOf(String(trusted.sign), String(trusted.box)) === trusted.fingerprint
  } catch {
    return false
  }
}

function verdictOn(
  envelope: Envelope,
  audience: string,
  known: { trusted: readonly TrustedSigner[]; now: number }
): Opened {
  const trusted = known.trusted.find((key) => key.fingerprint === envelope.signer)
  if (!trusted) return refusalOf('unknown-signer', { signer: String(envelope.signer) })
  if (!isComputedFromKeys(trusted)) return refusalOf('bad-trusted-key', { from: labelOf(trusted) })
  return signatureRefusal(envelope, audience, trusted) ?? entryOf(envelope, trusted, known.now)
}

// Open a sealed file as one identity, against the keys this machine trusts.
// The audience is recomputed from the list the file carries, so any edit to
// it fails the bindings rather than being taken at its word.
export function openSealed(
  ...[file, reader, trusted, now = Date.now()]: [unknown, Reader, readonly TrustedSigner[], number?]
): Opened {
  if (!isShareShaped(file)) return refusalOf('not-a-share-file')
  const audience = audienceOf(file.to)
  try {
    const envelope = envelopeOf(file, reader, audience)
    return envelope ? verdictOn(envelope, audience, { trusted, now }) : refusalOf('not-for-you')
  } catch {
    return refusalOf('tampered')
  }
}
