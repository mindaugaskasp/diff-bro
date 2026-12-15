import type { OfferService } from './OfferService'
import type { Pairing } from './pairingOver'
import type { Session } from './Ports/Session'
import type { RevokeService } from './RevokeService'

// Everything that runs while sharing is started under one identity key.
// Pairing, announcements and notices all use the key it started with.
export interface Runtime {
  readonly session: Session
  readonly pairing: Pairing
  readonly offers: OfferService
  readonly revoke: RevokeService
}
