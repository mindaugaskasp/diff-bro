import type { IdentityStoreService } from './IdentityStoreService'
import type { Desktop } from './Ports/Desktop'
import type { ShareFiles } from './Ports/ShareFiles'

export interface HandoutPorts {
  readonly identity: IdentityStoreService
  readonly desktop: Desktop
  readonly files: Pick<ShareFiles, 'keepText'>
  readonly encodeKey: (key: object) => string
  readonly translate: (key: string) => string
}
