import { createPrivateKey, sign } from 'node:crypto'
import type { Rotation } from '../../Domain/Rotation/Rotation'
import { ROTATION_FORMAT } from '../../Domain/Rotation/rotationFormat'
import { rotationBytes } from './rotationBytes'

interface Halves {
  readonly oldPriv: { readonly sign: string }
  readonly oldFp: string
  readonly newPriv: { readonly sign: string }
  readonly newFp: string
  readonly at?: number
}

// Signed by both halves, so neither signature alone can re-point a rotation.
export function signRotation({
  oldPriv,
  oldFp,
  newPriv,
  newFp,
  at: when = Date.now()
}: Halves): Rotation {
  const bytes = rotationBytes(oldFp, newFp, when)
  const signedBy = (pem: string): string =>
    sign(null, bytes, createPrivateKey(pem)).toString('base64')
  return {
    format: ROTATION_FORMAT,
    from: oldFp,
    to: newFp,
    at: when,
    byPrevious: signedBy(oldPriv.sign),
    bySelf: signedBy(newPriv.sign)
  }
}
