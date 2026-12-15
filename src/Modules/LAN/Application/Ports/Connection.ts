import type { Header } from '../../Domain/Frame/Header'

export interface Frame {
  readonly header: Header
  readonly body: Uint8Array | null
}

// One TCP connection to another computer on the network.
export interface Connection {
  readonly remote: string | undefined
  send(header: Header, body?: Uint8Array | null): void
  // Ends it once what was sent has gone out.
  close(): void
  destroy(): void
}

export interface ConnectionHandlers {
  readonly onFrame: (frame: Frame, connection: Connection) => void
  readonly onClose?: ((connection: Connection) => void) | undefined
  // Asked once a frame's header is in, before its body is kept.
  readonly isAccepted?: ((header: Header) => boolean) | undefined
}
