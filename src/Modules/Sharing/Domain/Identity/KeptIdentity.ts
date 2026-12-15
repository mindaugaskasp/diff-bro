import type { Identity } from './Identity.ts'

// The identity as its two files hold it: the public half may carry the name
// its owner hands it out under, and the record of the key it rotated from.
export interface KeptIdentity {
  readonly priv: Identity['priv']
  readonly pub: Identity['pub'] & { readonly label?: unknown; readonly rotation?: unknown }
}
