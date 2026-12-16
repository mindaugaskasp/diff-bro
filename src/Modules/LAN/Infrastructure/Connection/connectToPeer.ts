import type { Connection, ConnectionHandlers } from '../../Application/Ports/Connection'
import type { Endpoint } from '../../Domain/Peer/Peer'
import { isPeerAddress } from '../PrivateAddress/isPeerAddress'
import { connectTo } from './connectTo'

// A peer is dialled only where another machine can be.
export function connectToPeer(
  endpoint: Endpoint,
  handlers: ConnectionHandlers
): Promise<Connection> {
  if (!isPeerAddress(endpoint.address)) return Promise.reject(new Error('not-private'))
  return connectTo(endpoint, handlers)
}
