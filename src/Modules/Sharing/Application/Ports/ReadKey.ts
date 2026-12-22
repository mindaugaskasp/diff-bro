import type { PublicKey } from '../../Domain/PublicKey/PublicKey'

// A key read from a file or from text. Both throw when what they are given
// is not a key.
export interface ReadKey {
  readonly key: PublicKey & { readonly format: string; readonly rotation?: unknown }
  // Recomputed from the key material, never read from the file.
  readonly fp: string
  readonly defaultLabel: string
}
