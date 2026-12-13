import type { Addresses } from '../../Application/Ports/Addresses'
import type { Vetting } from '../../Application/Ports/Vetting'
import { bundleRefusal } from '../../Domain/SnippetBundle/bundleRefusal'
import type { KeptIdentity } from '../../Domain/Identity/KeptIdentity'
import { vettedConfig } from './vettedConfig'

const hasKeyPair = (half: unknown): boolean =>
  ['sign', 'box'].every((name) => typeof Reflect.get(Object(half), name) === 'string')

function isIdentity(vetted: unknown): vetted is KeptIdentity {
  if (typeof vetted !== 'object' || vetted === null) return false
  return hasKeyPair(Reflect.get(vetted, 'priv')) && hasKeyPair(Reflect.get(vetted, 'pub'))
}

// The vetting of a restored configuration, with the Mail module's rule for
// an address and the snippet bundle's own check.
export function vettingWith(addresses: Addresses): Vetting {
  return {
    vettedConfig: (bundle) =>
      vettedConfig(bundle, {
        isValidEmail: (email) => addresses.isValid(email),
        snippetRefusal: bundleRefusal
      }),
    identityOf: (vetted) => (isIdentity(vetted) ? vetted : null)
  }
}
