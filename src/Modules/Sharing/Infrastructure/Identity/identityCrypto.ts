import type { IdentityCrypto } from '../../Application/Ports/IdentityCrypto'
import { fingerprintOf } from '../PublicKey/fingerprintOf'
import { newIdentityKeys } from './newIdentityKeys'
import { publicHalvesOf } from './publicHalvesOf'
import { signRotation } from '../Rotation/signRotation'

export const identityCrypto: IdentityCrypto = {
  newKeys: newIdentityKeys,
  fingerprintOf,
  publicHalvesOf,
  signRotation,
  text: (bytes) => Buffer.from(bytes).toString(),
  bytes: (text) => Buffer.from(text)
}
