import type { Sighting } from '../../Domain/Peer/Peer'
import type { ConnectionHandlers } from './Connection'

// What this computer says of itself, or null while it is hidden.
export interface Presence {
  readonly name: string
  readonly port: number
}

export interface Listener {
  // Null when no address could be bound.
  readonly port: number | null
  close(): Promise<unknown>
}

// A peer as discovery heard it: where it is reached, and where its packet came from.
export interface Heard extends Sighting {
  readonly source: string
  readonly addr?: string | undefined
}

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
