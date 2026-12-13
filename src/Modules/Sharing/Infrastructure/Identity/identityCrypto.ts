import type { IdentityCrypto } from '../../Application/Ports/IdentityCrypto'
import { fingerprintOf } from '../PublicKey/fingerprintOf'
import { newIdentityKeys } from './newIdentityKeys'
import { signRotation } from '../Rotation/signRotation'

export const identityCrypto: IdentityCrypto = {
  newKeys: newIdentityKeys,
  fingerprintOf,
  signRotation,
  text: (bytes) => Buffer.from(bytes).toString(),
  bytes: (text) => Buffer.from(text)
}
