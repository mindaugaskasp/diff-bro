import { decodePublicKey } from './decodePublicKey'
import { pairingKeyText } from './pairingKeyText'
import type { ParsedKey } from './ParsedKey'
import { parseKeyText } from './parseKeyText'

// The name inside a paired key is never read: one stored before names were
// capped must not make the key unusable.
export function parsePairingKey(text: unknown): ParsedKey {
  return parseKeyText(pairingKeyText(decodePublicKey(text)))
}
