import type { ModuleApi } from '../composePreload'

type Listen = (channel: string, listener: (told: unknown) => void) => () => void
type Told = (told: unknown) => void

type Calls = Pick<
  ModuleApi,
  | 'sharingState'
  | 'updateSharing'
  | 'silenceSharing'
  | 'addPeer'
  | 'submitPairingCode'
  | 'cancelPairing'
  | 'confirmPairing'
  | 'pastePairingCode'
  | 'waitingOffers'
  | 'openOffer'
  | 'declineOffer'
  | 'stopSharingWith'
>

type Events = Record<
  'onLanChanged' | 'onLanPairing' | 'onLanItemArrived' | 'onLanItemsChanged' | 'onLanRevoked',
  (listener: Told) => () => void
>

function lanCalls(modules: ModuleApi): Calls {
  return {
    sharingState: modules.sharingState,
    updateSharing: modules.updateSharing,
    silenceSharing: modules.silenceSharing,
    addPeer: modules.addPeer,
    submitPairingCode: modules.submitPairingCode,
    cancelPairing: modules.cancelPairing,
    confirmPairing: modules.confirmPairing,
    pastePairingCode: modules.pastePairingCode,
    waitingOffers: modules.waitingOffers,
    openOffer: modules.openOffer,
    declineOffer: modules.declineOffer,
    stopSharingWith: modules.stopSharingWith
  }
}

function lanEvents(listen: Listen): Events {
  const heard =
    (channel: string) =>
    (listener: Told): (() => void) =>
      listen(channel, listener)
  return {
    onLanChanged: heard('lan:changed'),
    onLanPairing: heard('lan:pairing'),
    onLanItemArrived: heard('lan:itemArrived'),
    onLanItemsChanged: heard('lan:itemsChanged'),
    onLanRevoked: heard('lan:revoked')
  }
}

// Sharing on the local network, as the window reaches it: names and
// fingerprints only, never an address.
export function lanApi(modules: ModuleApi, listen: Listen): Calls & Events {
  return { ...lanCalls(modules), ...lanEvents(listen) }
}
