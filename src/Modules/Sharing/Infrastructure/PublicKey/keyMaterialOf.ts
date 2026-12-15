import { isAcceptedKeyFormat } from '../../Domain/PublicKey/isAcceptedKeyFormat'
import { decodePublicKey } from './decodePublicKey'

export interface KeyMaterial {
  readonly sign: string
  readonly box: string
  readonly label: unknown
  readonly rotation: unknown
}

// The two public halves an envelope carries, with its name and its record.
// Throws for an envelope that is not a key of the format this release takes.
export function keyMaterialOf(text: unknown): KeyMaterial {
  const { format, sign, box, label, rotation } = decodePublicKey(text)
  const hasKeys = typeof sign === 'string' && typeof box === 'string' && sign !== '' && box !== ''
  if (!isAcceptedKeyFormat(format) || !hasKeys) throw new Error('bad format')
  return { sign, box, label, rotation }
}
