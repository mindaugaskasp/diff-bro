import { createPublicKey, verify } from 'node:crypto'
import type { PublicKey } from '../../Domain/PublicKey/PublicKey'
import type { Rotation } from '../../Domain/Rotation/Rotation'
import { ROTATION_FORMAT } from '../../Domain/Rotation/rotationFormat'
import { fingerprintOf } from '../PublicKey/fingerprintOf'
import { rotationBytes } from './rotationBytes'

type Fields = Readonly<Record<string, unknown>>

function isRotationShaped(
  record: unknown
): record is Fields & Pick<Rotation, 'from' | 'to' | 'at'> {
  if (typeof record !== 'object' || record === null) return false
  const field = (name: string): unknown => Reflect.get(record, name)
  const isNamed = typeof field('from') === 'string' && typeof field('to') === 'string'
  return field('format') === ROTATION_FORMAT && isNamed && Number.isFinite(field('at'))
}

// Whether a rotation record was signed by both keys it names. The previous
// signing key comes from the key already trusted, never from the file, or the
// record would vouch for itself. It must describe these keys, not merely be
// well formed.
export function isRotationValid(
  record: unknown,
  previousSignKey: string,
  next: PublicKey
): boolean {
  if (!isRotationShaped(record)) return false
  const bytes = rotationBytes(record.from, record.to, record.at)
  const isSignedBy = (signature: unknown, pem: string): boolean =>
    verify(null, bytes, createPublicKey(pem), Buffer.from(String(signature), 'base64'))
  try {
    if (record.to !== fingerprintOf(next.sign, next.box)) return false
    return (
      isSignedBy(record['byPrevious'], previousSignKey) && isSignedBy(record['bySelf'], next.sign)
    )
  } catch {
    return false
  }
}
