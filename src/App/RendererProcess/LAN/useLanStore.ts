import { type LanClient, type LanEvents, createLanStore } from '../../../Modules/LAN/renderer'
import { lanDesk } from './lanDesk'

const client: LanClient = {
  sharingState: (request) => window.api.sharingState(request),
  updateSharing: (request) => window.api.updateSharing(request),
  silenceSharing: (request) => window.api.silenceSharing(request),
  addPeer: (request) => window.api.addPeer(request),
  submitPairingCode: (request) => window.api.submitPairingCode(request),
  cancelPairing: (request) => window.api.cancelPairing(request),
  confirmPairing: (request) => window.api.confirmPairing(request),
  pastePairingCode: (request) => window.api.pastePairingCode(request),
  waitingOffers: (request) => window.api.waitingOffers(request),
  openOffer: (request) => window.api.openOffer(request),
  declineOffer: (request) => window.api.declineOffer(request),
  stopSharingWith: (request) => window.api.stopSharingWith(request)
}

// What main says without being asked.
const events: LanEvents = {
  onChanged: (listener): void => {
    window.api.onLanChanged(listener)
  },
  onPairing: (listener): void => {
    window.api.onLanPairing(listener)
  },
  onOfferArrived: (listener): void => {
    window.api.onLanItemArrived(listener)
  },
  onOffersChanged: (listener): void => {
    window.api.onLanItemsChanged(listener)
  },
  onRevoked: (listener): void => {
    window.api.onLanRevoked(listener)
  }
}

export const useLanStore = createLanStore({ client, events, desk: lanDesk })
