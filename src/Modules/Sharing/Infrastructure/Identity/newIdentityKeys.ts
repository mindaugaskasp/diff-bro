import { generateKeyPairSync } from 'node:crypto'
import type { Identity } from '../../Domain/Identity/Identity.ts'
import { KEY_FORMAT } from '../../Domain/PublicKey/keyFormat.ts'
import { fingerprintOf } from '../PublicKey/fingerprintOf.ts'

// A fresh Ed25519 signing key and X25519 agreement key.
export function newIdentityKeys(): Identity {
  const signing = generateKeyPairSync('ed25519')
  const agreeing = generateKeyPairSync('x25519')
  const sign = signing.publicKey.export({ type: 'spki', format: 'pem' }).toString()
  const box = agreeing.publicKey.export({ type: 'spki', format: 'pem' }).toString()
  return {
    priv: {
      sign: signing.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      box: agreeing.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    },
    pub: { format: KEY_FORMAT, sign, box, fingerprint: fingerprintOf(sign, box) }
  }
}
