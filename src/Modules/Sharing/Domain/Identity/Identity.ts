import type { PublicKey } from '../PublicKey/PublicKey.ts'

// An Ed25519 signing key and an X25519 agreement key. The fingerprint covers
// both public halves and anchors every trust decision.
export interface Identity {
  readonly priv: PublicKey
  readonly pub: PublicKey & { readonly format: string; readonly fingerprint: string }
}
