import type { OfferSummary } from '../Domain/Offer/Offer'
import type { RateLimit } from '../Domain/Throttle/RateLimit'
import type { FrameCrypto } from './Ports/FrameCrypto'
import type { OfferInbox } from './Ports/OfferInbox'
import type { Sharing } from './Ports/Sharing'
import type { TrustedSendersService } from './TrustedSendersService'

export interface ReceiverPorts {
  readonly sharing: Sharing
  readonly senders: TrustedSendersService
  readonly inbox: OfferInbox
  readonly crypto: FrameCrypto
  readonly notify: (summary: OfferSummary) => void
  // A few a minute per sender, and more per address.
  readonly senderLimit: RateLimit
  readonly remoteLimit: RateLimit
  readonly now: () => number
}
