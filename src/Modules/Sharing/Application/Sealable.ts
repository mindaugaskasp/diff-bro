import type { KeptIdentity } from '../Domain/Identity/KeptIdentity'

export interface Sealable {
  readonly entry: unknown
  readonly fingerprints: unknown
  // Passed in, not loaded here: whoever calls has already answered for it.
  readonly identity: KeptIdentity
}
