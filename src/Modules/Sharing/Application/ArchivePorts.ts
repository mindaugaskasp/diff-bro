import type { IdentityStoreService } from './IdentityStoreService'
import type { Archive } from './Ports/Archive'
import type { Desktop } from './Ports/Desktop'
import type { ShareFiles } from './Ports/ShareFiles'
import type { Vetting } from './Ports/Vetting'
import type { RotationService } from './RotationService'
import type { TrustStoreService } from './TrustStoreService'

export interface ArchivePorts {
  readonly identity: IdentityStoreService
  readonly rotation: RotationService
  readonly trust: TrustStoreService
  readonly archive: Archive
  readonly vetting: Vetting
  readonly files: Pick<ShareFiles, 'textAt' | 'keepText'>
  readonly desktop: Desktop
  readonly translate: (key: string) => string
}
