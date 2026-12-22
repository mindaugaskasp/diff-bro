import { type Pinia, createPinia, setActivePinia } from 'pinia'
import { channelApi } from '../../../../src/Shared/Ipc/channelApi'
import { addPeerChannel } from '../../../../src/Modules/LAN/Contract/AddPeerChannel'
import { cancelPairingChannel } from '../../../../src/Modules/LAN/Contract/CancelPairingChannel'
import { confirmPairingChannel } from '../../../../src/Modules/LAN/Contract/ConfirmPairingChannel'
import { declineOfferChannel } from '../../../../src/Modules/LAN/Contract/DeclineOfferChannel'
import type { LanClient } from '../../../../src/Modules/LAN/Contract/LanClient'
import { openOfferChannel } from '../../../../src/Modules/LAN/Contract/OpenOfferChannel'
import { pastePairingCodeChannel } from '../../../../src/Modules/LAN/Contract/PastePairingCodeChannel'
import { sharingStateChannel } from '../../../../src/Modules/LAN/Contract/SharingStateChannel'
import { silenceSharingChannel } from '../../../../src/Modules/LAN/Contract/SilenceSharingChannel'
import { stopSharingWithChannel } from '../../../../src/Modules/LAN/Contract/StopSharingWithChannel'
import { submitPairingCodeChannel } from '../../../../src/Modules/LAN/Contract/SubmitPairingCodeChannel'
import { updateSharingChannel } from '../../../../src/Modules/LAN/Contract/UpdateSharingChannel'
import { waitingOffersChannel } from '../../../../src/Modules/LAN/Contract/WaitingOffersChannel'
import { createLanStore } from '../../../../src/Modules/LAN/Renderer/createLanStore'
import AppIcon from '../../../../src/Shared/Ui/Icons/AppIcon.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import type { LanStore } from '../../../../src/Modules/LAN/Renderer/LanStore'
import type { LanEvents } from '../../../../src/Modules/LAN/Renderer/LanEvents'
import type { Offer } from '../../../../src/Modules/LAN/Renderer/Offer'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'
import type { Person } from '../../../../src/Modules/LAN/Renderer/Person'

type Fields = Record<string, unknown>

export const ANA_FP = 'aa'.repeat(16)
export const BEN_FP = 'bb'.repeat(16)

// What main says without being asked: the test calls what the store listens with.
interface Told {
  changed: (state: unknown) => void
  pairing: (view: PairingShown) => void
  offerArrived: (offer: Offer) => Promise<void>
  offersChanged: () => Promise<void>
  revoked: (who: Person) => void
}

// Main, as the window reaches it: it answers each channel by name, and a refusal
// set for a channel is what it answers instead.
export interface FakeMain {
  readonly state: Fields
  offers: Offer[]
  opened: { entry: Fields; from: string; fp: string }
  pasted: string
  readonly refusals: Map<string, string>
  readonly asked: [string, unknown][]
  readonly told: Told
}

export interface FakeDesk {
  readonly notices: string[]
  readonly snippets: [Fields, string][]
  readonly comparisons: Fields[]
  tabId: string | null
}

const idle = (): void => undefined
const idly = (): Promise<void> => Promise.resolve()

export const offerOf = (changes: Partial<Offer> = {}): Offer => ({
  id: 'offer-1',
  kind: 'diff',
  name: 'Before/after',
  from: 'Ana',
  fp: ANA_FP,
  receivedAt: Date.now(),
  expiresAt: Date.now() + 86_400_000,
  ...changes
})

function newMain(): FakeMain {
  return {
    state: {
      isEnabled: true,
      isVisible: true,
      hasPopups: true,
      silencedUntil: 0,
      name: 'My Mac',
      isOnline: true,
      peers: []
    },
    offers: [],
    opened: { entry: { kind: 'diff', name: 'Sent', snapshot: {} }, from: 'Ana', fp: ANA_FP },
    pasted: 'ABC234',
    refusals: new Map(),
    asked: [],
    told: { changed: idle, pairing: idle, offerArrived: idly, offersChanged: idly, revoked: idle }
  }
}

export const newDesk = (): FakeDesk => ({
  notices: [],
  snippets: [],
  comparisons: [],
  tabId: 'tab-1'
})

type Answer = (main: FakeMain, request: unknown) => unknown

const ANSWERS: ReadonlyMap<string, Answer> = new Map<string, Answer>([
  ['lan:state', (main): unknown => ({ ...main.state })],
  ['lan:update', (main, request): unknown => Object.assign(main.state, request)],
  ['lan:silence', (main): unknown => ({ ...main.state })],
  ['lan:add', (): unknown => ({ id: 'request-1' })],
  ['lan:submitCode', (): unknown => ({ isMatched: true })],
  ['lan:cancel', (): unknown => null],
  ['lan:confirm', (): unknown => null],
  ['lan:pasteCode', (main): unknown => ({ code: main.pasted })],
  ['lan:items', (main): unknown => [...main.offers]],
  ['lan:openItem', (main): unknown => main.opened],
  ['lan:declineItem', (): unknown => null],
  ['lan:stopSharing', (): unknown => ({ name: 'Ana' })]
])

function answerOf(main: FakeMain, name: string, request: unknown): unknown {
  main.asked.push([name, request])
  const refusal = main.refusals.get(name)
  if (refusal !== undefined) return { ok: false, error: refusal }
  return { ok: true, value: ANSWERS.get(name)?.(main, request) }
}

// The client over a bare invoke, as the preload builds it: main is what answers.
function clientOver(main: FakeMain): LanClient {
  const channels = [
    sharingStateChannel,
    updateSharingChannel,
    silenceSharingChannel,
    addPeerChannel,
    submitPairingCodeChannel,
    cancelPairingChannel,
    confirmPairingChannel,
    pastePairingCodeChannel,
    waitingOffersChannel,
    openOfferChannel,
    declineOfferChannel,
    stopSharingWithChannel
  ] as const
  return channelApi(channels, (name, request) => Promise.resolve(answerOf(main, name, request)))
}

function eventsOver({ told }: FakeMain): LanEvents {
  return {
    onChanged: (listener): void => void Object.assign(told, { changed: listener }),
    onPairing: (listener): void => void Object.assign(told, { pairing: listener }),
    onOfferArrived: (listener): void => void Object.assign(told, { offerArrived: listener }),
    onOffersChanged: (listener): void => void Object.assign(told, { offersChanged: listener }),
    onRevoked: (listener): void => void Object.assign(told, { revoked: listener })
  }
}

function deskOver(desk: FakeDesk): Parameters<typeof createLanStore>[0]['desk'] {
  return {
    showNotice: (text): void => void desk.notices.push(text),
    openSnippetDraft: (draft, title): string | null => {
      desk.snippets.push([{ ...draft }, title])
      return desk.tabId
    },
    openComparison: (opening): string | null => {
      desk.comparisons.push({ ...opening })
      return desk.tabId
    }
  }
}

export interface LanWorld {
  readonly main: FakeMain
  readonly desk: FakeDesk
  readonly pinia: Pinia
  readonly store: LanStore
}

// A fresh window's store over a scripted main and desk, under its own Pinia.
export function lanWorld(): LanWorld {
  const main = newMain()
  const desk = newDesk()
  const pinia = createPinia()
  setActivePinia(pinia)
  const useLanStore = createLanStore({
    client: clientOver(main),
    events: eventsOver(main),
    desk: deskOver(desk)
  })
  return { main, desk, pinia, store: useLanStore(pinia) }
}

export const askedNames = (main: FakeMain): string[] => main.asked.map(([name]) => name)

// The shapes an icon draws, to tell which one an element shows.
export function iconShapes(name: string): string {
  const { root, unmount } = mountComponent(AppIcon, { name })
  const shapes = root.querySelector('svg')?.innerHTML ?? ''
  unmount()
  return shapes
}

export const shapesIn = (element: Element): string => element.querySelector('svg')?.innerHTML ?? ''
