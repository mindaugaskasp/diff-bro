import type { PublicKey } from '../../Domain/PublicKey/PublicKey'

export interface ParsedKey {
  // The key, rebuilt to the current format.
  readonly key: PublicKey & { readonly format: string; readonly rotation?: unknown }
  // Recomputed from the key material, never read from the text.
  readonly fp: string
  readonly defaultLabel: string
}
