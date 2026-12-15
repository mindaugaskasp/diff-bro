import type { KeptIdentity } from '../../Domain/Identity/KeptIdentity'
import type { TrustedKey } from '../../Domain/Trust/TrustedKey'

type Fields = Readonly<Record<string, unknown>>

// What may be written of a decrypted backup, or why none of it may.
type VettedConfig =
  | { readonly error: string }
  | { readonly identity: unknown; readonly trusted: TrustedKey[] | null; readonly vault: unknown }

export interface Vetting {
  vettedConfig(bundle: Fields): VettedConfig
  // Narrows a vetted identity: it was checked to hold both halves.
  identityOf(vetted: unknown): KeptIdentity | null
}
