import type { Connection } from './Connection'
import type { Endpoint } from '../../Domain/Peer/Endpoint'
import type { ConnectionHandlers } from './ConnectionHandlers'

// The session and the connector, as the services that send use them.
export interface Network {
  endpointOf(fingerprint: string): Endpoint | null
  connect(endpoint: Endpoint, handlers: ConnectionHandlers): Promise<Connection>
}
