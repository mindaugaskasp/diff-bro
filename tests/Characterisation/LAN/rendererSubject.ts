// The one file that knows where the window's side of sharing on the local
// network lives: its store, what main tells it, and how a received item
// reaches the app's own tabs. The suite beside it is frozen through the
// conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import * as legacyActions from '../../../src/renderer/src/features/lan/itemActions.js'
import { pairingResult as legacyPairingResult } from '../../../src/renderer/src/features/lan/pairingResult.js'
import { needsUpdate as legacyNeedsUpdate } from '../../../src/renderer/src/features/lan/peerVersion.js'
import * as legacySilence from '../../../src/renderer/src/features/lan/silenceChoices.js'
import * as legacyCountdown from '../../../src/renderer/src/utils/countdown.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── small rules ──────────────────────────────────────────────────────────────

// The tag a received item is filed under: the sender, nested under lan.
export function receivedTag(from: unknown): string {
  return ask(legacyActions.receivedTag, from) as string
}

export interface EndText {
  readonly title: string
  readonly note?: string
  // What the person can do next, when there is something.
  readonly action: string | null
}

// What a request that ended says, by catalogue key, or null while it goes on.
export function pairingResult(view: { role: string; stage: string }): EndText | null {
  return ask(legacyPairingResult, view) as EndText | null
}

export function isUpdateNeeded(peer: { version?: number }): boolean {
  return ask(legacyNeedsUpdate, peer) as boolean
}

// The lengths notifications can be silenced for, each with its catalogue key.
export function silenceChoices(): { choice: number | string; labelKey: string }[] {
  const rows = legacySilence.SILENCE_CHOICES as Fields[]
  return rows.map((row) => ({
    choice: row['value'] as number | string,
    labelKey: String(row['labelKey'])
  }))
}

export function silenceLabelKey(choice: unknown): string {
  return ask(legacySilence.silenceLabelKey, choice) as string
}

// ── time, as the dialogs and the bell say it ─────────────────────────────────

// Minutes and seconds left, as 1:05.
export function countdownText(expiresAt: number, now: number): string {
  return ask(legacyCountdown.countdownText, expiresAt, now) as string
}

// Whole days left before something deletes itself: never fewer than one.
export function daysLeft(expiresAt: number, now: number): number {
  return ask(legacyCountdown.daysLeft, expiresAt, now) as number
}

export interface Age {
  readonly key: string
  readonly count?: number
}

// How long ago something arrived, as a catalogue key and the number it takes.
export function relativeAge(arrivedAt: number, now: number): Age {
  const said: Age[] = []
  ask(legacyCountdown.relativeAge, arrivedAt, now, (key: string, named?: Fields) => {
    said.push(named === undefined ? { key } : { key, count: Number(named['n']) })
    return ''
  })
  return said[0] ?? { key: '' }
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

vi.mock('../../../src/renderer/src/stores/diffStore.js', () => ({
  useDiffStore: (): Fields => ({
    showNotice: (text: string): void => {
      world.desk.notices.push(text)
    }
  })
}))

vi.mock('../../../src/renderer/src/stores/tabsStore.js', () => ({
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

const legacyState = ({
  isEnabled,
  isVisible,
  hasPopups,
  isOnline,
  peers,
  ...kept
}: State): Fields => ({
  ...kept,
  enabled: isEnabled,
  visible: isVisible,
  popups: hasPopups,
  online: isOnline,
  peers: peers.map(({ isTrusted, ...peer }) => ({ ...peer, trusted: isTrusted }))
})

const stateOf = (given: unknown): unknown =>
  typeof given === 'object' && given !== null && 'isEnabled' in given
    ? legacyState(given as State)
    : given

const main = (): Main => world.main

function patchOf(legacy: Fields): Fields {
  const { enabled, visible, popups, ...kept } = legacy
  return {
    ...kept,
    ...(enabled === undefined ? {} : { isEnabled: enabled }),
    ...(visible === undefined ? {} : { isVisible: visible }),
    ...(popups === undefined ? {} : { hasPopups: popups })
  }
}

// The bridge as the window sees it, over the main scripted now.
function bridge(): Fields {
  const answer = (refusal: string | null, told: Fields): Promise<Fields> =>
    Promise.resolve(refusal === null ? { ok: true, ...told } : { error: refusal })
  return {
    ['lanState']: (): Promise<unknown> => Promise.resolve(legacyState(main().state)),
    ['lanUpdate']: (patch: Fields): Promise<unknown> => {
      main().asked.push(['update', patchOf(patch)])
      world.main.state = { ...main().state, ...(patchOf(patch) as Partial<State>) }
      return Promise.resolve(legacyState(main().state))
    },
    ['lanSilence']: (choice: unknown): Promise<unknown> => {
      main().asked.push(['silence', choice])
      return Promise.resolve(legacyState(main().state))
    },
    ['lanAdd']: (fingerprint: unknown): Promise<unknown> => {
      main().asked.push(['add', fingerprint])
      return answer(main().addRefusal, { id: 'request-1' })
    },
    ['lanSubmitCode']: (id: unknown, code: unknown): Promise<unknown> => {
      main().asked.push(['submitCode', id, code])
      return Promise.resolve({ ok: true, matched: true })
    },
    ['lanCancel']: (id: unknown): Promise<unknown> => {
      main().asked.push(['cancel', id])
      return Promise.resolve({ ok: true })
    },
    ['lanConfirm']: (id: unknown, isAccepted: unknown): Promise<unknown> => {
      main().asked.push(['confirm', id, isAccepted])
      return Promise.resolve({ ok: true })
    },
    ['lanPasteCode']: (): Promise<unknown> =>
      Promise.resolve(
        main().clipboardCode === null ? { error: 'no-code' } : { code: main().clipboardCode }
      ),
    ['lanItems']: (): Promise<unknown> => Promise.resolve([...main().offers]),
    ['lanOpenItem']: (id: string): Promise<unknown> => {
      main().asked.push(['open', id])
      const sealed = main().sealed.get(id)
      return Promise.resolve(sealed ? { ok: true, ...sealed } : { error: 'gone' })
    },
    ['lanDeclineItem']: (id: unknown): Promise<unknown> => {
      main().asked.push(['decline', id])
      world.main.offers = main().offers.filter((offer) => offer.id !== id)
      return Promise.resolve({ ok: true })
    },
    ['lanStopSharing']: (fingerprint: unknown): Promise<unknown> => {
      main().asked.push(['stopSharing', fingerprint])
      return answer(main().stopRefusal, { name: 'Ana' })
    },
    ['onLanChanged']: (listener: (state: unknown) => void): void => {
      main().asked.push(['watch'])
      main().tell.changed = (state): void => {
        listener(stateOf(state))
      }
    },
    ['onLanPairing']: (listener: (view: View) => void): void => {
      main().tell.pairing = listener
    },
    ['onLanItemArrived']: (listener: (offer: Offer) => Promise<void>): void => {
      main().tell.offerArrived = listener
    },
    ['onLanItemsChanged']: (listener: () => Promise<void>): void => {
      main().tell.offersChanged = listener
    },
    ['onLanRevoked']: (listener: (who: { fp: string; name: string }) => void): void => {
      main().tell.revoked = listener
    }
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

const peersOf = (peers: unknown): Peer[] =>
  (peers as Fields[]).map(({ trusted, ...peer }) => ({
    ...(peer as unknown as Peer),
    isTrusted: trusted === true
  }))

function viewOf(store: Record<string, unknown>): LanStore {
  const act =
    (name: string) =>
    (...given: unknown[]): Promise<void> =>
      Promise.resolve(ask(store[name], ...given)).then(() => undefined)
  return {
    init: act('init'),
    update: (patch): Promise<void> => {
      const { isEnabled, isVisible, hasPopups, ...kept } = patch
      const legacy = {
        ...kept,
        ...(isEnabled === undefined ? {} : { enabled: isEnabled }),
        ...(isVisible === undefined ? {} : { visible: isVisible }),
        ...(hasPopups === undefined ? {} : { popups: hasPopups })
      }
      return act('update')(legacy)
    },
    state: () => ({
      isLoaded: store['loaded'] === true,
      isEnabled: store['enabled'] === true,
      isVisible: store['visible'] === true,
      hasPopups: store['popups'] === true,
      silencedUntil: Number(store['silencedUntil']),
      name: String(store['name']),
      isOnline: store['online'] === true,
      peers: peersOf(store['peers'])
    }),
    isActive: () => store['isActive'] === true,
    reachable: () => [...(store['reachable'] as Set<string>)],
    nearby: () => peersOf(store['nearby']),
    add: act('add'),
    pairing: () => (store['pairing'] as View | null) ?? null,
    submitCode: act('submitCode'),
    confirmAdd: (isAccepted) => void ask(store['confirmAdd'], isAccepted),
    cancelPairing: () => void ask(store['cancelPairing']),
    dismissPairing: () => void ask(store['dismissPairing']),
    retryPairing: act('retryPairing'),
    pasteCode: async (): Promise<Fields> => {
      const { error, ...told } = (await ask(store['pasteCode'])) as Fields
      return error === undefined ? told : { refusal: error }
    },
    lastAdded: (): { fp: string; isMine: boolean } | null => {
      const added = store['lastAdded'] as Fields | null
      return added && { fp: String(added['fp']), isMine: added['mine'] === true }
    },
    offers: () => [...(store['items'] as Offer[])],
    currentOffer: () => (store['currentOffer'] as Offer | null) ?? null,
    dismissOffers: () => void ask(store['dismissOffers']),
    declineOffer: act('declineItem'),
    openOffer: act('openItem'),
    receivedTabs: () => ({
      ...(store['received'] as Record<string, { from: string; expiresAt: number }>)
    }),
    forgetReceived: (tabId) => void ask(store['forgetReceived'], tabId),
    silence: act('silence'),
    isSilenced: () => store['isSilenced'] === true,
    silencedUntilText: () => String(store['silencedUntilText']),
    isBellShown: () => store['showsBell'] === true,
    isBellOpen: () => store['bellOpen'] === true,
    toggleBell: () => void ask(store['toggleBell']),
    closeBell: () => void ask(store['closeBell']),
    requests: () => [...(store['requests'] as View[])],
    liveRequests: () => [...(store['liveRequests'] as View[])],
    showRequest: (request) => void ask(store['showRequest'], request),
    declineRequest: (request) => void ask(store['declineRequest'], request),
    stopSharing: act('stopSharing'),
    revokedBy: () => (store['revokedBy'] as { fp: string; name: string } | null) ?? null
  }
}

export interface World {
  readonly main: Main
  readonly desk: Desk
  readonly store: LanStore
}

// A fresh window: main as scripted, no notices and no tabs, and the store.
export async function openWorld(): Promise<World> {
  world.main = newMain()
  world.desk = newDesk()
  setActivePinia(createPinia())
  Object.assign(window, { api: bridge() })
  // The store keeps what it listens to outside itself, so it is loaded afresh.
  vi.resetModules()
  const { useLanStore } =
    (await import('../../../src/renderer/src/features/lan/lanStore.js')) as unknown as {
      useLanStore: () => Record<string, unknown>
    }
  return { main: world.main, desk: world.desk, store: viewOf(useLanStore()) }
}
