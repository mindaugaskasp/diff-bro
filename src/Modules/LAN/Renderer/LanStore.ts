import type { StoreDefinition } from 'pinia'
import type { LanClient } from '../Contract/LanClient'

type Told<TMethod extends keyof LanClient> = Extract<
  Awaited<ReturnType<LanClient[TMethod]>>,
  { ok: true }
>['value']

type LanState = Told<'sharingState'>
export type Peer = LanState['peers'][number]
export type Offer = Told<'waitingOffers'>[number]
type SettingsPatch = Parameters<LanClient['updateSharing']>[0]
type PasteReply = Awaited<ReturnType<LanClient['pastePairingCode']>>

// One add in progress, as a screen shows it. A request this side has only
// just started has no id yet.
export interface PairingShown {
  readonly id?: string | undefined
  readonly role: string
  readonly stage: string
  readonly fp: string
  readonly name: string
  readonly expiresAt?: number | undefined
  readonly code?: string | undefined
  readonly confirm?: string | undefined
}

export interface Person {
  readonly fp: string
  readonly name: string
}

interface ReceivedDraft {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly tags: string[]
}

// The app around the store: its notices and its tabs.
export interface LanDesk {
  showNotice(text: string): void
  // Each answers the tab it opened, or null when none could be.
  openSnippetDraft(draft: ReceivedDraft, title: string): string | null
  openComparison(opening: {
    snapshot: object
    title: string
    suggestedTags: string[]
  }): string | null
}

// What main says without being asked.
export interface LanEvents {
  onChanged(listener: (state: unknown) => void): void
  onPairing(listener: (view: PairingShown) => void): void
  onOfferArrived(listener: (offer: Offer) => Promise<void>): void
  onOffersChanged(listener: () => Promise<void>): void
  onRevoked(listener: (who: Person) => void): void
}

export interface LanStorePorts {
  readonly client: LanClient
  readonly events: LanEvents
  readonly desk: LanDesk
}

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
