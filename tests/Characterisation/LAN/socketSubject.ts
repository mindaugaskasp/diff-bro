// The one file that knows where the TCP side of sharing on the local network
// lives. The suite beside it is frozen through the conversion; only these
// bindings move. Every real socket here is on the loopback.
import * as legacyServer from '../../../src/main/lan/server.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export const IDLE_MS = legacyServer.IDLE_MS as number
export const FRAME_DEADLINE_MS = legacyServer.FRAME_DEADLINE_MS as number
export const MAX_CONNECTIONS = legacyServer.MAX_CONNECTIONS as number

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
  const { isAccepted, ...others } = handlers
  return ask(legacyServer.listenOnPrivate, addresses, {
    ...others,
    accept: isAccepted
  }) as Promise<Listening>
}

export function connectTo(
  endpoint: { address: string; port: number },
  handlers: Handlers
): Promise<Connection> {
  return ask(legacyServer.connectTo, endpoint, handlers) as Promise<Connection>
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
  return ask(legacyServer.wrapSocket, socket, onFrame, isAccepted) as Connection
}
