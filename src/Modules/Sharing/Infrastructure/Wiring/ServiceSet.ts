import type { AddressService } from '../../Application/AddressService'
import type { ArchiveService } from '../../Application/ArchiveService'
import type { DiffShareService } from '../../Application/DiffShareService'
import type { IdentityStoreService } from '../../Application/IdentityStoreService'
import type { KeyHandoutService } from '../../Application/KeyHandoutService'
import type { KeyOfferService } from '../../Application/KeyOfferService'
import type { RotationService } from '../../Application/RotationService'
import type { TrustStoreService } from '../../Application/TrustStoreService'

// Every service of the module, as the routes and the start function share them.
export interface ServiceSet {
  readonly store: IdentityStoreService
  readonly rotation: RotationService
  readonly handout: KeyHandoutService
  readonly trust: TrustStoreService
  readonly addresses: AddressService
  readonly offers: KeyOfferService
  readonly diffs: DiffShareService
  readonly archive: ArchiveService
}
