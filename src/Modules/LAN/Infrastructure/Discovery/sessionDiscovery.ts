import type { Sockets } from '../../Application/Ports/Sockets'
import { encodeAnnouncement } from './encodeAnnouncement'
import { openDiscovery } from './openDiscovery'
import type { Presence } from '../../Application/Ports/Presence'

// Discovery as the session asks for it: what it says of itself is a name and
// a port, written here as packets under this computer's fingerprint.
export function sessionDiscovery(
  selfFp: string,
  openMulticast: typeof openDiscovery = openDiscovery
): Sockets['discover'] {
  const packetOf =
    (told: Presence | null, ttl?: number) =>
    (addr: string): Buffer | null =>
      told && encodeAnnouncement({ fp: selfFp, name: told.name, port: told.port, ttl, addr })
  return async ({ addresses, presence, onPeer }) => {
    const multicast = await openMulticast({
      addresses,
      announcement: (address) => packetOf(presence())(address),
      onPeer
    })
    return {
      announce: multicast.announce,
      query: multicast.query,
      sayGoodbye: (gone) => multicast.sendEach(packetOf(gone, 0)),
      close: multicast.close
    }
  }
}
