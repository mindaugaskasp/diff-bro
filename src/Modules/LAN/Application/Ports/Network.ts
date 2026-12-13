import type { Endpoint } from '../../Domain/Peer/Peer'
import type { Connection, ConnectionHandlers } from './Connection'

// The session and the connector, as the services that send use them.
export interface Network {
  endpointOf(fingerprint: string): Endpoint | null
  connect(endpoint: Endpoint, handlers: ConnectionHandlers): Promise<Connection>
}
