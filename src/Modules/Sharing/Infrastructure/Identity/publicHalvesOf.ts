import { createPublicKey } from 'node:crypto'

const SPKI_PEM = { type: 'spki', format: 'pem' } as const

// The public keys a private pair implies, exported as newIdentityKeys exports them.
export function publicHalvesOf(priv: { sign: string; box: string }): { sign: string; box: string } {
  return {
    sign: createPublicKey(priv.sign).export(SPKI_PEM).toString(),
    box: createPublicKey(priv.box).export(SPKI_PEM).toString()
  }
}
