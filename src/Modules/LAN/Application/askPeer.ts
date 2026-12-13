import type { Header } from '../Domain/Frame/Header'
import type { Connection } from './Ports/Connection'
import type { Network } from './Ports/Network'

export type Answer = { readonly header: Header } | 'offline' | 'timeout' | 'closed'

export interface Asked {
  readonly fingerprint: string
  readonly header: Header
  readonly body?: Uint8Array | null
  readonly timeoutMs: number
}

// Sends one frame to a peer and waits for one frame back. Whichever comes
// first settles it: the answer, the peer hanging up, or time running out.
export function askPeer(
  network: Network,
  { fingerprint, header, body, timeoutMs }: Asked
): Promise<Answer> {
  const endpoint = network.endpointOf(fingerprint)
  if (!endpoint) return Promise.resolve('offline')
  return new Promise((resolve) => {
    const held: { connection: Connection | null } = { connection: null }
    const timer = setTimeout(() => {
      held.connection?.destroy()
      resolve('timeout')
    }, timeoutMs)
    const onFrame = (frame: { header: Header }, connection: Connection): void => {
      clearTimeout(timer)
      connection.close()
      resolve({ header: frame.header })
    }
    const sent = (connection: Connection): void => {
      held.connection = connection
      connection.send(header, body)
    }
    const onClose = (): void => {
      resolve('closed')
    }
    network.connect(endpoint, { onFrame, onClose }).then(sent, () => {
      resolve('offline')
    })
  })
}
