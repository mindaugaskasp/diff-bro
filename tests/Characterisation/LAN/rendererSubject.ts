// The one file that knows where the window's side of sharing on the local
// network lives: its store, what main tells it, and how a received item
// reaches the app's own tabs. The suite beside it was frozen through the
// conversion; only these bindings moved.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { lanDesk } from '../../../src/App/RendererProcess/LAN/lanDesk'
import { countdownText as moduleCountdownText } from '../../../src/Modules/LAN/Domain/Pairing/countdownText'
import { daysLeft as moduleDaysLeft } from '../../../src/Modules/LAN/Domain/Offer/daysLeft'
import { isUpdateNeeded as moduleIsUpdateNeeded } from '../../../src/Modules/LAN/Domain/Peer/isUpdateNeeded'
import { pairingEndText } from '../../../src/Modules/LAN/Domain/Pairing/pairingEndText'
import { receivedTag as moduleReceivedTag } from '../../../src/Modules/LAN/Domain/Offer/receivedTag'
import { relativeAge as moduleRelativeAge } from '../../../src/Modules/LAN/Domain/Offer/relativeAge'
import { silenceLabelKey as moduleSilenceLabelKey } from '../../../src/Modules/LAN/Domain/Notification/silenceLabelKey'
import { SILENCE_ROWS } from '../../../src/Modules/LAN/Domain/Notification/silenceRows'
import { createLanStore } from '../../../src/Modules/LAN/Renderer/createLanStore'
import type { LanStorePorts } from '../../../src/Modules/LAN/Renderer/LanStorePorts'

type Fields = Readonly<Record<string, unknown>>

// ── small rules ──────────────────────────────────────────────────────────────

// The tag a received item is filed under: the sender, nested under lan.
export function receivedTag(from: unknown): string {
  return moduleReceivedTag(from)
}

export interface EndText {
  readonly title: string
  readonly note?: string
  // What the person can do next, when there is something.
  readonly action: string | null
}

// What a request that ended says, by catalogue key, or null while it goes on.
export function pairingResult(view: { role: string; stage: string }): EndText | null {
  return pairingEndText(view) as EndText | null
}

export function isUpdateNeeded(peer: { version?: number }): boolean {
  return moduleIsUpdateNeeded(peer)
}

// The lengths notifications can be silenced for, each with its catalogue key.
export function silenceChoices(): { choice: number | string; labelKey: string }[] {
  return SILENCE_ROWS.map(({ choice, labelKey }) => ({ choice, labelKey }))
}

export function silenceLabelKey(choice: unknown): string {
  return moduleSilenceLabelKey(choice)
}

// ── time, as the dialogs and the bell say it ─────────────────────────────────

// Minutes and seconds left, as 1:05.
export function countdownText(expiresAt: number, now: number): string {
  return moduleCountdownText(expiresAt, now)
}

// Whole days left before something deletes itself: never fewer than one.
export function daysLeft(expiresAt: number, now: number): number {
  return moduleDaysLeft(expiresAt, now)
}

export interface Age {
  readonly key: string
  readonly count?: number
}

// How long ago something arrived, as a catalogue key and the number it takes.
export function relativeAge(arrivedAt: number, now: number): Age {
  return moduleRelativeAge(arrivedAt, now)
}

// ── main, as the suite scripts it ────────────────────────────────────────────

interface Peer {
  readonly fp: string
  readonly name: string
  readonly version?: number
  readonly isTrusted: boolean
}

interface State {
  readonly isEnabled: boolean
  readonly isVisible: boolean
  readonly hasPopups: boolean
  readonly silencedUntil: number
  readonly name: string
  readonly isOnline: boolean
  readonly peers: Peer[]
}

export interface Offer {
  readonly id: string
  readonly kind: string
  readonly name: string
  readonly from: string
  readonly fp: string
  readonly receivedAt: number
  readonly expiresAt: number
}

export interface View {
  readonly id?: string
  readonly role: string
  readonly stage: string
  readonly fp: string
  readonly name: string
  readonly code?: string
  readonly confirm?: string
}

interface Main {
  state: State
  offers: Offer[]
  // Why main refuses the next add or stop, if it does.
  addRefusal: string | null
  stopRefusal: string | null
  // What an item opens to, by its id; one that is not here is gone.
  readonly sealed: Map<string, { entry: Fields; from?: string }>
  clipboardCode: string | null
  // Every question asked of main, in order.
  readonly asked: unknown[][]
  // What main says without being asked.
  readonly tell: {
    changed: (state: unknown) => void
    pairing: (view: View) => void
    offerArrived: (offer: Offer) => Promise<void>
    offersChanged: () => Promise<void>
    revoked: (who: { fp: string; name: string }) => void
  }
}

// The app around the store: its notices and its tabs.
interface Desk {
  readonly notices: string[]
  readonly openedSnippets: Fields[]
  readonly openedComparisons: { title: unknown; snapshot: Fields; suggestedTags: unknown }[]
  tabId: string | null
}

const idle = (): void => undefined
const idly = (): Promise<void> => Promise.resolve()

const world: { main: Main; desk: Desk } = { main: newMain(), desk: newDesk() }

function newMain(): Main {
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
    addRefusal: null,
    stopRefusal: null,
    sealed: new Map(),
    clipboardCode: null,
    asked: [],
    tell: { changed: idle, pairing: idle, offerArrived: idly, offersChanged: idly, revoked: idle }
  }
}

function newDesk(): Desk {
  return { notices: [], openedSnippets: [], openedComparisons: [], tabId: 'tab-1' }
}

vi.mock('../../../src/App/RendererProcess/Comparison/useDiffStore', () => ({
  useDiffStore: (): Fields => ({
    showNotice: (text: string): void => {
      world.desk.notices.push(text)
    }
  })
}))

vi.mock('../../../src/App/RendererProcess/Tabs/useTabsStore', () => ({
  useTabsStore: (): Fields => {
    const tab: { id: string | null; suggestedTags?: unknown } = { id: world.desk.tabId }
    return {
      tabs: [tab],
      openSnippet: (draft: Fields, title: string): string | null => {
        world.desk.openedSnippets.push({
          title,
          name: draft['initialName'],
          content: draft['initialContent'],
          language: draft['initialLanguage'],
          tags: draft['initialTags']
        })
        return world.desk.tabId
      },
      open: (snapshot: Fields, named: Fields): string | null => {
        const opened = { title: named['name'], snapshot, suggestedTags: undefined as unknown }
        world.desk.openedComparisons.push(opened)
        // The tab's tags are set after it opens; they are read back from it.
        Object.defineProperty(tab, 'suggestedTags', {
          set: (tags: unknown) => {
            opened.suggestedTags = tags
          }
        })
        return world.desk.tabId
      }
    }
  }
}))

const main = (): Main => world.main

const told = (answer: unknown): Promise<never> =>
  Promise.resolve({ ok: true, value: answer } as never)
const answerOf = (refusal: string | null, answer: unknown): Promise<never> =>
  refusal === null ? told(answer) : Promise.resolve({ ok: false, error: refusal } as never)

// Main as the window reaches it, over the main scripted now.
const client: LanStorePorts['client'] = {
  sharingState: () => told(main().state),
  updateSharing: (patch) => {
    main().asked.push(['update', { ...patch }])
    world.main.state = { ...main().state, ...(patch as Partial<State>) }
    return told(main().state)
  },
  silenceSharing: ({ choice }) => {
    main().asked.push(['silence', choice])
    return told(main().state)
  },
  addPeer: ({ fingerprint }) => {
    main().asked.push(['add', fingerprint])
    return answerOf(main().addRefusal, { id: 'request-1' })
  },
  submitPairingCode: ({ id, code }) => {
    main().asked.push(['submitCode', id, code])
    return told({ isMatched: true })
  },
  cancelPairing: ({ id }) => {
    main().asked.push(['cancel', id])
    return told(null)
  },
  confirmPairing: ({ id, isAccepted }) => {
    main().asked.push(['confirm', id, isAccepted])
    return told(null)
  },
  pastePairingCode: () =>
    answerOf(main().clipboardCode === null ? 'no-code' : null, { code: main().clipboardCode }),
  waitingOffers: () => told([...main().offers]),
  openOffer: ({ id }) => {
    main().asked.push(['open', id])
    const sealed = main().sealed.get(id)
    const answer = sealed && {
      fp: '',
      from: main().offers.find((offer) => offer.id === id)?.from ?? '',
      ...sealed
    }
    return answerOf(sealed ? null : 'gone', answer)
  },
  declineOffer: ({ id }) => {
    main().asked.push(['decline', id])
    world.main.offers = main().offers.filter((offer) => offer.id !== id)
    return told(null)
  },
  stopSharingWith: ({ fingerprint }) => {
    main().asked.push(['stopSharing', fingerprint])
    return answerOf(main().stopRefusal, { name: 'Ana' })
  }
}

// What main says without being asked: the suite calls what the store listens with.
const events: LanStorePorts['events'] = {
  onChanged: (listener) => {
    main().asked.push(['watch'])
    main().tell.changed = listener
  },
  onPairing: (listener) => {
    main().tell.pairing = listener
  },
  onOfferArrived: (listener) => {
    main().tell.offerArrived = listener
  },
  onOffersChanged: (listener) => {
    main().tell.offersChanged = listener
  },
  onRevoked: (listener) => {
    main().tell.revoked = listener
  }
}

// ── the store ────────────────────────────────────────────────────────────────

interface LanStore {
  readonly init: () => Promise<void>
  readonly update: (patch: Partial<State>) => Promise<void>
  readonly state: () => State & { isLoaded: boolean }
  readonly isActive: () => boolean
  // The fingerprints an item can be sent to now.
  readonly reachable: () => string[]
  readonly nearby: () => Peer[]
  readonly add: (peer: { fp: string; name: string }) => Promise<void>
  readonly pairing: () => View | null
  readonly submitCode: (code: string) => Promise<void>
  readonly confirmAdd: (isAccepted: boolean) => void
  readonly cancelPairing: () => void
  readonly dismissPairing: () => void
  readonly retryPairing: () => Promise<void>
  readonly pasteCode: () => Promise<Fields>
  readonly lastAdded: () => { fp: string; isMine: boolean } | null
  readonly offers: () => Offer[]
  readonly currentOffer: () => Offer | null
  readonly dismissOffers: () => void
  readonly declineOffer: (id: string) => Promise<void>
  readonly openOffer: (id: string) => Promise<void>
  // Tab id → who sent what it holds, and when that deletes itself.
  readonly receivedTabs: () => Readonly<Record<string, { from: string; expiresAt: number }>>
  readonly forgetReceived: (tabId: string) => void
  readonly silence: (choice: number | string) => Promise<void>
  readonly isSilenced: () => boolean
  readonly silencedUntilText: () => string
  readonly isBellShown: () => boolean
  readonly isBellOpen: () => boolean
  readonly toggleBell: () => void
  readonly closeBell: () => void
  readonly requests: () => View[]
  readonly liveRequests: () => View[]
  readonly showRequest: (request: View) => void
  readonly declineRequest: (request: View) => void
  readonly stopSharing: (peer: { fp: string; name: string }) => Promise<void>
  readonly revokedBy: () => { fp: string; name: string } | null
}

function viewOf(store: ReturnType<ReturnType<typeof createLanStore>>): LanStore {
  return {
    init: () => store.init(),
    update: (patch) => store.update(patch),
    state: () => ({
      isLoaded: store.isLoaded,
      isEnabled: store.isEnabled,
      isVisible: store.isVisible,
      hasPopups: store.hasPopups,
      silencedUntil: store.silencedUntil,
      name: store.name,
      isOnline: store.isOnline,
      peers: store.peers.map((peer) => ({ ...peer }) as Peer)
    }),
    isActive: () => store.isActive(),
    reachable: () => [...store.reachable()],
    nearby: () => store.nearby().map((peer) => ({ ...peer }) as Peer),
    add: (peer) => store.add(peer),
    pairing: () => (store.pairing as View | null) ?? null,
    submitCode: (code) => store.submitCode(code),
    confirmAdd: (isAccepted): void => {
      store.confirmAdd(isAccepted)
    },
    cancelPairing: (): void => {
      store.cancelPairing()
    },
    dismissPairing: (): void => {
      store.dismissPairing()
    },
    retryPairing: () => store.retryPairing(),
    pasteCode: async (): Promise<Fields> => {
      const pasted = await store.pasteCode()
      return pasted.ok ? { ...pasted.value } : { refusal: pasted.error }
    },
    lastAdded: () => store.lastAdded && { ...store.lastAdded },
    offers: () => [...store.offers],
    currentOffer: () => store.currentOffer(),
    dismissOffers: (): void => {
      store.dismissOffers()
    },
    declineOffer: (id) => store.declineOffer(id),
    openOffer: (id) => store.openOffer(id),
    receivedTabs: () => ({ ...store.received }),
    forgetReceived: (tabId): void => {
      store.forgetReceived(tabId)
    },
    silence: (choice) => store.silence(choice),
    isSilenced: () => store.isSilenced(),
    silencedUntilText: () => store.silencedUntilText(),
    isBellShown: () => store.isBellShown(),
    isBellOpen: () => store.isBellOpen,
    toggleBell: (): void => {
      store.toggleBell()
    },
    closeBell: (): void => {
      store.closeBell()
    },
    requests: () => store.requests.map((request) => ({ ...request }) as View),
    liveRequests: () => store.liveRequests().map((request) => ({ ...request }) as View),
    showRequest: (request): void => {
      store.showRequest(request)
    },
    declineRequest: (request): void => {
      store.declineRequest(request)
    },
    stopSharing: (peer) => store.stopSharing(peer),
    revokedBy: () => store.revokedBy && { ...store.revokedBy }
  }
}

export interface World {
  readonly main: Main
  readonly desk: Desk
  readonly store: LanStore
}

// A fresh window: main as scripted, no notices and no tabs, and the store. A
// received item reaches the tabs through the app's own binding.
export function openWorld(): Promise<World> {
  world.main = newMain()
  world.desk = newDesk()
  setActivePinia(createPinia())
  const useLanStore = createLanStore({ client, events, desk: lanDesk })
  return Promise.resolve({ main: world.main, desk: world.desk, store: viewOf(useLanStore()) })
}
