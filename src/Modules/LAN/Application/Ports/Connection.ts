import type { Header } from '../../Domain/Frame/Header'

// One TCP connection to another computer on the network.
export interface Connection {
  readonly remote: string | undefined
  send(header: Header, body?: Uint8Array | null): void
  // Ends it once what was sent has gone out.
  close(): void
  destroy(): void
}
