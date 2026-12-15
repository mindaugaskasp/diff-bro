import type { SharedEntry } from '../../Domain/Offer/SharedEntry'
import type { TrustedKey } from '../../Domain/Delivery/TrustedKey'

export interface Identity {
  readonly priv: { readonly sign: string }
  readonly pub: { readonly fingerprint: string }
}

// What Sharing does for the network: identity, the trust store and sealing.
// Private keys stay behind it; this module signs only through `priv.sign`
// handed to the platform's own signer.
export interface Sharing {
  identity(): Promise<Identity>
  trustedKeys(): Promise<TrustedKey[]>
  storeTrusted(key: unknown, fingerprint: string, label: string): Promise<void>
  removeTrusted(fingerprint: string): Promise<void>
  // The name as it may be kept, or null when another key already wears it.
  checkedName(fingerprint: string, label: string): Promise<string | null>
  // This computer's public key as it travels in a pairing request.
  pairingKeyText(identity: Identity): string
  // Throws for text that is not a key.
  parsePairingKey(text: string): { readonly fp: string; readonly key: unknown }
  sealedEntry(entry: SharedEntry, identity: Identity, recipients: readonly TrustedKey[]): unknown
  // What a sealed file holds, the name the user gave its signer, and the
  // signer's fingerprint. Null unless it opens under one of this computer's
  // keys and was signed by someone trusted.
  openedEntry(
    sealed: unknown
  ): Promise<{ readonly entry: unknown; readonly from: string; readonly signer: string } | null>
  // Why an entry's dates are not ones to send, or null.
  ttlFault(entry: SharedEntry): string | null
  isSecretSnippet(snippetId: string): boolean
}
