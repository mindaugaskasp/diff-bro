import type { FrameCrypto } from './Ports/FrameCrypto'
import type { Network } from './Ports/Network'
import type { PendingNotices } from './Ports/PendingNotices'
import type { Sharing } from './Ports/Sharing'

export interface RevokePorts {
  readonly sharing: Sharing
  readonly network: Network
  readonly pending: PendingNotices
  readonly crypto: FrameCrypto
  readonly forgetOffersFrom: (fingerprint: string) => void
  readonly onTrustChanged: () => void
  readonly tellWindows: (channel: 'lan:itemsChanged' | 'lan:revoked', told: unknown) => void
  readonly now: () => number
}
