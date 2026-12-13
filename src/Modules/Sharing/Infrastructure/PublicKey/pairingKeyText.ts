import { encodePublicKey } from './encodePublicKey'

// Pairing saves a key under the name the person clicked, so a key travels
// without the name inside it.
export function pairingKeyText(key: object): string {
  const unnamed = Object.entries(key).filter(([field]) => field !== 'label')
  return encodePublicKey(Object.fromEntries(unnamed))
}
