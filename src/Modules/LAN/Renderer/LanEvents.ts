import type { Offer } from './Offer'
import type { PairingShown } from './PairingShown'
import type { Person } from './Person'

// What main says without being asked.
export interface LanEvents {
  onChanged(listener: (state: unknown) => void): void
  onPairing(listener: (view: PairingShown) => void): void
  onOfferArrived(listener: (offer: Offer) => Promise<void>): void
  onOffersChanged(listener: () => Promise<void>): void
  onRevoked(listener: (who: Person) => void): void
}
