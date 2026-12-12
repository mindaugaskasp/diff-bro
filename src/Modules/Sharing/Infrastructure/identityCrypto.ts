import type { IdentityCrypto } from '../Application/Ports/IdentityCrypto'
import { fingerprintOf } from './fingerprintOf'
import { newIdentityKeys } from './newIdentityKeys'
import { signRotation } from './signRotation'

export const identityCrypto: IdentityCrypto = {
  newKeys: newIdentityKeys,
  fingerprintOf,
  signRotation,
  text: (bytes) => Buffer.from(bytes).toString(),
  bytes: (text) => Buffer.from(text)
}
