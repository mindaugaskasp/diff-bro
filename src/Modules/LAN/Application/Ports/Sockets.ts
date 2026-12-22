import type { ConnectionHandlers } from './ConnectionHandlers'
import type { Heard } from './Heard'
import type { Listener } from './Listener'
import type { Presence } from './Presence'
export interface Discovery {
  announce(): Promise<unknown>
  query(): Promise<unknown>
  // Tells every interface that a presence is gone; nothing when there was none.
  sayGoodbye(gone: Presence | null): Promise<unknown>
  close(): Promise<unknown>
}

export interface DiscoveryOpening {
  readonly addresses: readonly string[]
  readonly presence: () => Presence | null
  readonly onPeer: (peer: Heard) => void
}

// The only sockets the app opens, both bound to private interfaces.
export interface Sockets {
  // This machine's private IPv4 addresses now.
  readonly interfaceAddresses: () => string[]
  readonly listen: (addresses: readonly string[], handlers: ConnectionHandlers) => Promise<Listener>
  readonly discover: (opening: DiscoveryOpening) => Promise<Discovery>
}
