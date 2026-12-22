import type { IdentityStoreService } from './IdentityStoreService'
import type { IdentityCrypto } from './Ports/IdentityCrypto'
import type { IdentityFiles } from './Ports/IdentityFiles'

export interface RotationPorts {
  readonly store: IdentityStoreService
  readonly crypto: Pick<IdentityCrypto, 'newKeys' | 'signRotation'>
  readonly files: Pick<IdentityFiles, 'removeRetired'>
}
