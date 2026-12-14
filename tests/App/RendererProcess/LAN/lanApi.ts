type WindowApi = Window['api']
type Offer = Extract<Awaited<ReturnType<WindowApi['waitingOffers']>>, { ok: true }>['value'][number]
type PairingListener = Parameters<WindowApi['onLanPairing']>[0]

export interface LanMain {
  readonly api: Partial<WindowApi>
  // Main telling the window of a pairing, the way it does unasked.
  readonly pair: PairingListener
}

const ignore = (): void => undefined

export const LAN_STATE = {
  isEnabled: true,
  isVisible: true,
  hasPopups: true,
  silencedUntil: 0,
  name: 'Studio Mac',
  isOnline: true,
  peers: []
}

// The channels the LAN views ask main on opening, answered as main would.
export function lanMain(offers: Offer[] = [], extra: Partial<WindowApi> = {}): LanMain {
  const listeners: PairingListener[] = []
  const api: Partial<WindowApi> = {
    onLanChanged: ignore,
    onLanPairing: (listener): void => {
      listeners.push(listener)
    },
    onLanItemArrived: ignore,
    onLanItemsChanged: ignore,
    onLanRevoked: ignore,
    sharingState: () => Promise.resolve({ ok: true, value: LAN_STATE }),
    waitingOffers: () => Promise.resolve({ ok: true, value: offers }),
    ...extra
  }
  return {
    api,
    pair: (view): void => {
      for (const listener of listeners) listener(view)
    }
  }
}
