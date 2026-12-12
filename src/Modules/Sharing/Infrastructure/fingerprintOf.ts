import { createHash, createPublicKey } from 'node:crypto'

const HEX_DIGITS = 32

// Covers both public keys and anchors every trust decision, so it has to
// resist a crafted keypair: 128 bits keeps a second preimage at about 2^128.
export function fingerprintOf(signPem: string, boxPem: string): string {
  const digest = createHash('sha256')
  digest.update(createPublicKey(signPem).export({ type: 'spki', format: 'der' }))
  digest.update(createPublicKey(boxPem).export({ type: 'spki', format: 'der' }))
  return digest.digest('hex').slice(0, HEX_DIGITS)
}
