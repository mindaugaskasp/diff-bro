import type { Connection } from '../../Application/Ports/Connection'
import { isPeerAddress } from '../PrivateAddress/isPeerAddress'
import { connectTo } from './connectTo'
import type { ConnectionHandlers } from '../../Application/Ports/ConnectionHandlers'
import type { Endpoint } from '../../Domain/Peer/Endpoint'

// A peer is dialled only where another machine can be.
export function connectToPeer(
  endpoint: Endpoint,
  handlers: ConnectionHandlers
): Promise<Connection> {
  if (!isPeerAddress(endpoint.address)) return Promise.reject(new Error('not-private'))
  return connectTo(endpoint, handlers)
}
