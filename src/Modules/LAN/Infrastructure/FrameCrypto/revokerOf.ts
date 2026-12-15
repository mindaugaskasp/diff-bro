import { createPublicKey, verify } from 'node:crypto'
import type { TrustedKey } from '../../Domain/Delivery/TrustedKey'
import { revokeMessage } from './revokeMessage'
import { REVOKE_TTL_MS } from './revokeTtlMs'

export interface Known {
  readonly trusted: readonly TrustedKey[]
  // This computer's own fingerprint.
  readonly ownFp: string
  readonly now: number
}

type Fields = Readonly<Record<string, unknown>>

const CLOCK_SKEW_MS = 5 * 60 * 1000

function fieldsOf(notice: unknown): Fields {
  return typeof notice === 'object' && notice !== null ? { ...notice } : {}
}

// Older than the current trust is an old notice replayed after they were added back.
function isTimely(when: number, signer: TrustedKey, now: number): boolean {
  const isFresh = when <= now + CLOCK_SKEW_MS && now - when <= REVOKE_TTL_MS
  const addedAt = Number(signer.addedAt)
  return isFresh && when >= (Number.isNaN(addedAt) ? 0 : addedAt)
}

function isSignedBy(signKey: string, message: Buffer, signature: unknown): boolean {
  try {
    return verify(null, message, createPublicKey(signKey), Buffer.from(String(signature), 'base64'))
  } catch {
    return false
  }
}

// Who a stop-sharing notice is from, or null when it is not one to act on:
// not from someone trusted, not for this computer, changed, or too old.
export function revokerOf(
  notice: unknown,
  { trusted, ownFp, now }: Known
): { fp: string; name: string } | null {
  const { fp: fingerprint, at: when, sig } = fieldsOf(notice)
  const signer = trusted.find((known) => known.fingerprint === fingerprint)
  if (signer?.sign === undefined || typeof when !== 'number') return null
  if (!isTimely(when, signer, now)) return null
  const message = revokeMessage({ fp: signer.fingerprint, recipient: ownFp, when })
  return isSignedBy(signer.sign, message, sig)
    ? { fp: signer.fingerprint, name: signer.label }
    : null
}
