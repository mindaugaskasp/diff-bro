import type { StoreDefinition } from 'pinia'
import type { LanClient } from '../Contract/LanClient'
import type { PairingShown } from './PairingShown'
import type { Person } from './Person'
import type { Offer } from './Offer'
import type { Told } from './Told'

type LanState = Told<'sharingState'>
export type Peer = LanState['peers'][number]

type SettingsPatch = Parameters<LanClient['updateSharing']>[0]
type PasteReply = Awaited<ReturnType<LanClient['pastePairingCode']>>

export interface LanStoreState extends LanState {
  isLoaded: boolean
  pairing: PairingShown | null
  offers: Offer[]
  // What pops up, the one on screen first.
  offerQueue: string[]
  isBellOpen: boolean
  // Tab id → who sent what it holds, and when that deletes itself.
  received: Record<string, { from: string; expiresAt: number }>
  // Requests to be added that wait under the bell.
  requests: PairingShown[]
  confirmStop: Person | null
  revokedBy: Person | null
  lastAdded: { fp: string; isMine: boolean } | null
  isWatching: boolean
}

export interface StateActions {
  applyState: (told: unknown) => void
  init: () => Promise<void>
  update: (patch: SettingsPatch) => Promise<void>
  silence: (choice: number | string) => Promise<void>
  isActive: () => boolean
  // The fingerprints something can be sent to now.
  reachable: () => Set<string>
  nearby: () => Peer[]
  isSilenced: () => boolean
  silencedUntilText: () => string
}

export interface PairingActions {
  showPairing: (view: PairingShown) => void
  add: (person: Person) => Promise<void>
  submitCode: (code: string) => Promise<void>
  confirmAdd: (isAccepted: boolean) => void
  cancelPairing: () => void
  dismissPairing: () => void
  retryPairing: () => Promise<void>
  pasteCode: () => Promise<PasteReply>
  showRequest: (request: PairingShown) => void
  declineRequest: (request: PairingShown) => void
  liveRequests: () => PairingShown[]
}

export interface OfferActions {
  loadOffers: () => Promise<void>
  offerArrived: (offer: Offer) => Promise<void>
  dismissOffers: () => void
  declineOffer: (id: string) => Promise<void>
  openOffer: (id: string) => Promise<void>
  forgetReceived: (tabId: string) => void
  currentOffer: () => Offer | null
}

export interface BellActions {
  isBellShown: () => boolean
  toggleBell: () => void
  closeBell: () => void
  askToStop: (person: Person) => void
  cancelStop: () => void
  stopSharing: (person: Person) => Promise<void>
  dismissRevoked: () => void
}

type LanActions = StateActions & PairingActions & OfferActions & BellActions
export type Self = LanStoreState & LanActions

type NoGetters = Record<string, never>

export type LanStoreDefinition = StoreDefinition<'lan', LanStoreState, NoGetters, LanActions>
export type LanStore = ReturnType<LanStoreDefinition>
