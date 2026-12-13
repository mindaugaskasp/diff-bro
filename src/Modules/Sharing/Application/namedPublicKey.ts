import type { KeptIdentity } from '../Domain/Identity/KeptIdentity'
import { KeyNameError } from '../Domain/KeyName/KeyNameError'
import { keyNameProblem } from '../Domain/KeyName/keyNameProblem'
import { normalizeKeyName } from '../Domain/KeyName/normalizeKeyName'
import type { IdentityStoreService } from './IdentityStoreService'

// Every hand-out of this key carries a valid name: the one given, or the one
// already kept. A missing or over-long name refuses it, and a new one is
// kept for next time.
export async function namedPublicKey(
  store: IdentityStoreService,
  given: unknown
): Promise<KeptIdentity['pub'] & { readonly label: string }> {
  const identity = await store.identity()
  const wanted = given ?? identity.pub.label
  const problem = keyNameProblem(wanted)
  if (problem) throw new KeyNameError(problem)
  const named = { ...identity.pub, label: normalizeKeyName(wanted) }
  if (identity.pub.label !== named.label) await store.keep({ priv: identity.priv, pub: named })
  return named
}
