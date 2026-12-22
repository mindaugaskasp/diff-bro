import type { IdentityStoreService } from './IdentityStoreService'
import type { Desktop } from './Ports/Desktop'
import type { KeyReader } from './Ports/KeyReader'
import type { TrustStoreService } from './TrustStoreService'

export interface OfferPorts {
  readonly identity: IdentityStoreService
  readonly trust: TrustStoreService
  readonly reader: KeyReader
  readonly desktop: Desktop
  readonly translate: (key: string) => string
}
