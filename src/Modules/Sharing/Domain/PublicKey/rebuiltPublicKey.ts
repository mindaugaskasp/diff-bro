import { KEY_FORMAT } from './keyFormat.ts'
import type { PublicKey } from './PublicKey.ts'

type Rebuilt = PublicKey & { readonly format: string; readonly rotation?: unknown }

// A public key rebuilt to the current format, carrying only what a peer may
// act on. A rotation record travels with it: it is checked against a key
// from the local trust store, so passing it through asserts nothing.
export function rebuiltPublicKey(key: PublicKey & { readonly rotation?: unknown }): Rebuilt {
  const rebuilt = { format: KEY_FORMAT, sign: key.sign, box: key.box }
  return key.rotation ? { ...rebuilt, rotation: key.rotation } : rebuilt
}
