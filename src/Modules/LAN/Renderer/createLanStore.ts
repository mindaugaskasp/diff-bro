import { defineStore } from 'pinia'
import { bellActions } from './bellActions'
import type { LanStoreDefinition, LanStoreState } from './LanStore'
import { offerActions } from './offerActions'
import { pairingActions } from './pairingActions'
import { stateActions } from './stateActions'
import type { LanStorePorts } from './LanStorePorts'

// The window's side of sharing on the local network: names and fingerprints
// only, never an address or a port.
export function createLanStore(ports: LanStorePorts): LanStoreDefinition {
  return defineStore('lan', {
    state: (): LanStoreState => ({
      isLoaded: false,
      isEnabled: false,
      isVisible: false,
      hasPopups: true,
      silencedUntil: 0,
      name: '',
      isOnline: false,
      peers: [],
      pairing: null,
      offers: [],
      offerQueue: [],
      isBellOpen: false,
      received: {},
      requests: [],
      confirmStop: null,
      revokedBy: null,
      lastAdded: null,
      isWatching: false
    }),
    actions: {
      ...stateActions(ports),
      ...pairingActions(ports),
      ...offerActions(ports),
      ...bellActions(ports)
    }
  })
}
