import type { Desktop } from './Ports/Desktop'
import type { Sealing } from './Ports/Sealing'
import type { ShareFiles } from './Ports/ShareFiles'
import type { RotationService } from './RotationService'
import type { TrustStoreService } from './TrustStoreService'

export interface SharePorts {
  readonly rotation: RotationService
  readonly trust: TrustStoreService
  readonly sealing: Sealing
  readonly files: ShareFiles
  readonly desktop: Desktop
  readonly translate: (key: string, count?: number) => string
}
