import type { FrameCrypto } from './Ports/FrameCrypto'
import type { Network } from './Ports/Network'
import type { OfferInbox } from './Ports/OfferInbox'
import type { Sharing } from './Ports/Sharing'

export interface OfferPorts {
  readonly sharing: Sharing
  readonly network: Network
  readonly inbox: OfferInbox
  readonly crypto: FrameCrypto
  readonly now: () => number
}
