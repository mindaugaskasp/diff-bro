// The one file that knows where the TCP side of sharing on the local network
// lives. The suite beside it was frozen through the conversion; only these
// bindings moved. Every real socket here is on the loopback.
import { connectTo as moduleConnectTo } from '../../../src/Modules/LAN/Infrastructure/Connection/connectTo'
import { connectionOver as moduleConnectionOver } from '../../../src/Modules/LAN/Infrastructure/Connection/connectionOver'
import { listenOnPrivate as moduleListen } from '../../../src/Modules/LAN/Infrastructure/Connection/listenOnPrivate'
import { SOCKET_LIMITS } from '../../../src/Modules/LAN/Infrastructure/Connection/socketLimits'

type Fields = Readonly<Record<string, unknown>>

export const IDLE_MS: number = SOCKET_LIMITS.idleMs
export const FRAME_DEADLINE_MS: number = SOCKET_LIMITS.frameDeadlineMs
export const MAX_CONNECTIONS: number = SOCKET_LIMITS.maxConnections

export interface Frame {
  readonly header: Fields
  readonly body: Buffer | null
}

export interface Connection {
  readonly remote: string | undefined
  readonly send: (header: unknown, body?: Buffer) => void
  // Ends it once what was sent has gone out.
  readonly close: () => void
  readonly destroy: () => void
}

export interface Handlers {
  readonly onFrame: (frame: Frame, connection: Connection) => void
  readonly onClose?: (connection: Connection) => void
  // Asked once a frame's header is in, before its body is kept.
  readonly isAccepted?: (header: Fields) => boolean
}

export interface Listening {
  // Null when no address could be bound.
  readonly port: number | null
  readonly close: () => Promise<unknown>
}

export function listenOnPrivate(
  addresses: readonly string[],
  handlers: Handlers
): Promise<Listening> {
  return moduleListen(addresses, handlers as never)
}

export function connectTo(
  endpoint: { address: string; port: number },
  handlers: Handlers
): Promise<Connection> {
  return moduleConnectTo(endpoint, handlers as never) as Promise<Connection>
}

// A socket, as much of one as a connection uses.
export interface RawSocket {
  readonly remoteAddress?: string
  setTimeout(delayMs: number, onIdle: () => void): void
  on(event: string, listener: (payload: Buffer) => void): unknown
  ['write'](bytes: Buffer): unknown
  end(): unknown
  destroy(): unknown
}

export function connectionOver(
  socket: RawSocket,
  onFrame: Handlers['onFrame'],
  isAccepted?: Handlers['isAccepted']
): Connection {
  return moduleConnectionOver(socket, onFrame as never, isAccepted) as Connection
}
