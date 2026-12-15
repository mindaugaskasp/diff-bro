import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type Offer,
  type View,
  type World,
  isUpdateNeeded,
  openWorld,
  pairingResult,
  receivedTag,
  silenceChoices,
  silenceLabelKey
} from './rendererSubject'

const ANA = 'aa'.repeat(16)
const BEN = 'bb'.repeat(16)
const NOW = 1_700_000_000_000
const ana = { fp: ANA, name: 'Ana' }
const offer = (id: string, changes: Partial<Offer> = {}): Offer => ({
  id,
  kind: 'snippet',
  name: 'Query',
  from: 'Ana',
  fp: ANA,
  receivedAt: NOW,
  expiresAt: NOW + 1000,
  ...changes
})
const holderView = (stage: string, changes: Partial<View> = {}): View => ({
  id: 'request-9',
  role: 'holder',
  stage,
  fp: BEN,
  name: 'Ben',
  ...changes
})

let app: World

beforeEach(async () => {
  app = await openWorld()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('small rules', () => {
  it('files a received item under its sender, nested under lan and no deeper', () => {
    expect(receivedTag('Ana')).toBe('lan/ana')
    expect(receivedTag('Ana/Work')).toBe('lan/ana-work')
    expect(receivedTag(null)).toBe('lan')
    expect(receivedTag('x'.repeat(60))).toHaveLength(40)
  })

  it.each([
    [
      'adder',
      'mismatch',
      { title: 'lan.result.mismatch', note: 'lan.result.mismatchAdder', action: 'retry' }
    ],
    [
      'holder',
      'mismatch',
      { title: 'lan.result.mismatch', note: 'lan.result.requestNewCode', action: null }
    ],
    [
      'adder',
      'expired',
      { title: 'lan.result.expired', note: 'lan.result.expiredAdder', action: 'retry' }
    ],
    [
      'holder',
      'expired',
      { title: 'lan.result.expired', note: 'lan.result.requestNewCode', action: null }
    ],
    [
      'adder',
      'cancelled',
      { title: 'lan.result.cancelled', note: 'lan.result.cancelledNote', action: null }
    ],
    [
      'adder',
      'connection-lost',
      { title: 'lan.result.connectionLost', note: 'lan.result.connectionLostNote', action: 'retry' }
    ],
    [
      'holder',
      'connection-lost',
      { title: 'lan.result.connectionLost', note: 'lan.result.connectionLostNote', action: null }
    ],
    ['adder', 'declined', { title: 'lan.result.declined', note: undefined, action: null }]
  ])('says how a request ended for the %s at %s', (role, stage, text) => {
    expect(pairingResult({ role, stage })).toEqual(text)
  })

  it.each([['connecting'], ['enter-code'], ['show-code'], ['confirm'], ['added'], ['toString']])(
    'says nothing of a request at %s',
    (stage) => {
      expect(pairingResult({ role: 'adder', stage })).toBeNull()
    }
  )

  it('lists a peer that speaks an older protocol as needing an update', () => {
    expect(isUpdateNeeded({ version: 1 })).toBe(true)
    expect(isUpdateNeeded({})).toBe(true)
    expect(isUpdateNeeded({ version: 2 })).toBe(false)
  })

  it('offers seven lengths of silence, each with its own text', () => {
    expect(silenceChoices().map((row) => row.choice)).toEqual([1, 5, 10, 30, 60, 1440, 'forever'])
    expect(silenceChoices().map((row) => row.labelKey)).toEqual(
      [1, 5, 10, 30, 60, 1440, 'forever'].map((choice) => `lan.silence.choice.${String(choice)}`)
    )
    expect(silenceLabelKey(5)).toBe('lan.silence.choice.5')
    expect(silenceLabelKey('forever')).toBe('lan.silence.choice.forever')
    expect(silenceLabelKey(7)).toBe('lan.silence.choice.60')
  })
})

describe('what the window knows', () => {
  it('is nothing until main has answered, then what main said', async () => {
    expect(app.store.state()).toMatchObject({ isLoaded: false, isEnabled: false, peers: [] })
    app.main.state = { ...app.main.state, peers: [{ ...ana, isTrusted: true }] }
    await app.store.init()
    expect(app.store.state()).toEqual({ ...app.main.state, isLoaded: true })
  })

  it('follows what main says changed, and listens only once', async () => {
    await app.store.init()
    await app.store.init()
    app.main.tell.changed({ ...app.main.state, name: 'Renamed', isOnline: false })
    expect(app.store.state()).toMatchObject({ name: 'Renamed', isOnline: false })
    expect(app.main.asked.filter(([what]) => what === 'watch')).toHaveLength(1)
  })

  it.each([[null], [undefined], ['on'], [7]])('ignores a state of %j', async (state) => {
    await app.store.init()
    app.main.tell.changed(state)
    expect(app.store.state()).toEqual({ ...app.main.state, isLoaded: true })
  })

  it('sends a change to main and shows what main answers', async () => {
    await app.store.init()
    await app.store.update({ isVisible: false })
    expect(app.main.asked.at(-1)).toEqual(['update', { isVisible: false }])
    expect(app.store.state().isVisible).toBe(false)
  })

  it('is active, with people to reach, only while sharing is on and online', async () => {
    const peers = [
      { ...ana, isTrusted: true },
      { fp: BEN, name: 'Ben', isTrusted: false }
    ]
    app.main.state = { ...app.main.state, peers }
    await app.store.init()
    expect(app.store.isActive()).toBe(true)
    expect(app.store.reachable()).toEqual([ANA, BEN])
    expect(app.store.nearby()).toEqual([{ fp: BEN, name: 'Ben', isTrusted: false }])
    app.main.tell.changed({ ...app.main.state, isOnline: false })
    expect([app.store.isActive(), app.store.nearby()]).toEqual([false, []])
    expect(app.store.reachable()).toEqual([ANA, BEN])
    app.main.tell.changed({ ...app.main.state, isEnabled: false })
    expect([app.store.isActive(), app.store.reachable(), app.store.nearby()]).toEqual([
      false,
      [],
      []
    ])
  })
})

describe('adding someone', () => {
  beforeEach(async () => {
    await app.store.init()
  })

  it('shows the dialog at once, then what main says of each step', async () => {
    const adding = app.store.add(ana)
    expect(app.store.pairing()).toEqual({ role: 'adder', stage: 'connecting', ...ana })
    await adding
    expect(app.main.asked.at(-1)).toEqual(['add', ANA])
    app.main.tell.pairing({ id: 'request-1', role: 'adder', stage: 'enter-code', ...ana })
    expect(app.store.pairing()).toMatchObject({ id: 'request-1', stage: 'enter-code' })
  })

  it('says the connection was lost when main refuses', async () => {
    app.main.addRefusal = 'not-reachable'
    await app.store.add(ana)
    expect(app.store.pairing()).toEqual({ role: 'adder', stage: 'connection-lost', ...ana })
  })

  it('sends the code typed for the request on screen, and nothing while there is none', async () => {
    await app.store.submitCode('ABC234')
    expect(app.main.asked.filter(([what]) => what === 'submitCode')).toEqual([])
    app.main.tell.pairing({ id: 'request-1', role: 'adder', stage: 'enter-code', ...ana })
    await app.store.submitCode('ABC234')
    expect(app.main.asked.at(-1)).toEqual(['submitCode', 'request-1', 'ABC234'])
  })

  it('closes the dialog, says who was added, and remembers it when it was this side that asked', () => {
    app.main.tell.pairing({ id: 'request-1', role: 'adder', stage: 'added', ...ana })
    expect(app.store.pairing()).toBeNull()
    expect(app.desk.notices).toEqual(['Added Ana'])
    expect(app.store.lastAdded()).toEqual({ fp: ANA, isMine: true })
    app.main.tell.pairing(holderView('added'))
    expect(app.store.lastAdded()).toEqual({ fp: BEN, isMine: false })
  })

  it('tells main of a cancel and clears the dialog; a retry starts again', async () => {
    app.main.tell.pairing({ id: 'request-1', role: 'adder', stage: 'enter-code', ...ana })
    app.store.cancelPairing()
    expect(app.store.pairing()).toBeNull()
    expect(app.main.asked.at(-1)).toEqual(['cancel', 'request-1'])
    app.main.tell.pairing({ id: 'request-1', role: 'adder', stage: 'mismatch', ...ana })
    await app.store.retryPairing()
    expect(app.main.asked.at(-1)).toEqual(['add', ANA])
    expect(app.store.pairing()).toMatchObject({ stage: 'connecting' })
  })

  it('clears a result that was dismissed without telling main', () => {
    app.main.tell.pairing({ id: 'request-1', role: 'adder', stage: 'expired', ...ana })
    const asked = app.main.asked.length
    app.store.dismissPairing()
    expect(app.store.pairing()).toBeNull()
    expect(app.main.asked).toHaveLength(asked)
    app.store.cancelPairing()
    expect(app.main.asked).toHaveLength(asked)
  })

  it('pastes only what main says is a code', async () => {
    expect(await app.store.pasteCode()).toEqual({ refusal: 'no-code' })
    app.main.clipboardCode = 'ABC234'
    expect(await app.store.pasteCode()).toEqual({ code: 'ABC234' })
  })
})

describe('the confirm step', () => {
  beforeEach(async () => {
    await app.store.init()
  })

  // The adder is waiting on this answer, so it is never parked under the bell.
  it('is shown to the holder even while notifications are silenced', () => {
    app.main.tell.changed({ ...app.main.state, hasPopups: false })
    app.main.tell.pairing(holderView('show-code', { code: 'ABC234' }))
    expect(app.store.pairing()).toBeNull()
    app.main.tell.pairing(holderView('confirm', { confirm: 'WXYZ' }))
    expect(app.store.pairing()).toMatchObject({ stage: 'confirm', confirm: 'WXYZ' })
    expect(app.store.requests()).toEqual([])
  })

  it('tells main the answer; adding waits for main, declining closes at once', () => {
    app.main.tell.pairing(holderView('confirm'))
    app.store.confirmAdd(true)
    expect(app.main.asked.at(-1)).toEqual(['confirm', 'request-9', true])
    expect(app.store.pairing()).not.toBeNull()
    app.store.confirmAdd(false)
    expect(app.main.asked.at(-1)).toEqual(['confirm', 'request-9', false])
    expect(app.store.pairing()).toBeNull()
  })
})

describe('what arrives, and the bell', () => {
  beforeEach(async () => {
    app.main.offers = [offer('o1')]
    await app.store.init()
  })

  it('lists what waits, and shows the bell for it', () => {
    expect(app.store.offers()).toEqual([offer('o1')])
    expect(app.store.isBellShown()).toBe(true)
    expect(app.store.currentOffer()).toBeNull()
  })

  it('pops an arrival up while notifications are shown, the newest last', async () => {
    app.main.offers = [offer('o1'), offer('o2')]
    await app.main.tell.offerArrived(offer('o2'))
    await app.main.tell.offerArrived(offer('o1'))
    await app.main.tell.offerArrived(offer('o2'))
    expect(app.store.currentOffer()).toEqual(offer('o1'))
    await app.store.declineOffer('o1')
    expect(app.store.currentOffer()).toEqual(offer('o2'))
  })

  it('keeps an arrival under the bell while silenced', async () => {
    app.main.tell.changed({ ...app.main.state, silencedUntil: Date.now() + 60_000 })
    await app.main.tell.offerArrived(offer('o1'))
    expect(app.store.currentOffer()).toBeNull()
    expect(app.store.offers()).toHaveLength(1)
    expect([app.store.isSilenced(), app.store.isBellShown()]).toEqual([true, true])
  })

  it('declines nothing when a popup is closed: it goes, the item stays', async () => {
    await app.main.tell.offerArrived(offer('o1'))
    const asked = app.main.asked.length
    app.store.dismissOffers()
    expect(app.store.currentOffer()).toBeNull()
    expect(app.store.offers()).toHaveLength(1)
    expect(app.main.asked).toHaveLength(asked)
  })

  it('drops from the queue what main no longer holds', async () => {
    await app.main.tell.offerArrived(offer('o1'))
    app.main.offers = []
    await app.main.tell.offersChanged()
    expect([app.store.currentOffer(), app.store.offers()]).toEqual([null, []])
  })

  it('declines in main, and forgets it here at once', async () => {
    await app.store.declineOffer('o1')
    expect(app.main.asked.at(-1)).toEqual(['decline', 'o1'])
    expect(app.store.offers()).toEqual([])
  })

  it('opens a snippet as a draft tagged with its sender, and marks the tab as received', async () => {
    const entry = {
      kind: 'snippet',
      name: 'Query',
      expiresAt: NOW + 1000,
      snippet: { content: 'select 1', language: 'sql', tags: ['db'] }
    }
    app.main.sealed.set('o1', { entry, from: 'Ana (work)' })
    app.store.toggleBell()
    await app.store.openOffer('o1')
    expect(app.desk.openedSnippets).toEqual([
      {
        title: 'Query',
        name: 'Query',
        content: 'select 1',
        language: 'sql',
        tags: ['db', 'lan/ana (work)']
      }
    ])
    expect(app.store.receivedTabs()).toEqual({
      'tab-1': { from: 'Ana (work)', expiresAt: NOW + 1000 }
    })
    expect([app.store.offers(), app.store.isBellOpen()]).toEqual([[], false])
    app.store.forgetReceived('no-such-tab')
    app.store.forgetReceived('tab-1')
    expect(app.store.receivedTabs()).toEqual({})
  })

  it('opens a comparison as it was sent, with its sender as a suggested tag', async () => {
    const entry = {
      kind: 'diff',
      name: 'Before/after',
      expiresAt: NOW + 5,
      snapshot: { mode: 'paste', pasteLeft: 'a' }
    }
    app.main.sealed.set('o1', { entry })
    await app.store.openOffer('o1')
    expect(app.desk.openedComparisons).toMatchObject([
      {
        title: 'Before/after',
        snapshot: { mode: 'paste', pasteLeft: 'a', pasteRight: '' },
        suggestedTags: ['lan/ana']
      }
    ])
    expect(app.store.receivedTabs()).toEqual({ 'tab-1': { from: 'Ana', expiresAt: NOW + 5 } })
  })

  it('says so when it is no longer there, or when no tab could open', async () => {
    await app.store.openOffer('o1')
    expect(app.desk.notices).toEqual(['That item is no longer available.'])
    expect(app.store.receivedTabs()).toEqual({})
    app.main.sealed.set('o2', {
      entry: { kind: 'snippet', name: 'n', expiresAt: 1, snippet: { content: 'c' } },
      from: 'Ana'
    })
    app.desk.tabId = null
    await app.store.openOffer('o2')
    expect(app.store.receivedTabs()).toEqual({})
    expect(app.desk.openedSnippets.at(-1)).toMatchObject({ language: 'auto', tags: ['lan/ana'] })
  })

  it('clears the popups when silenced, tells main, and says for how long', async () => {
    await app.main.tell.offerArrived(offer('o1'))
    await app.store.silence(5)
    expect(app.store.currentOffer()).toBeNull()
    expect(app.main.asked.at(-1)).toEqual(['silence', 5])
    await app.store.silence('forever')
    expect(app.desk.notices).toEqual([
      'Popups silenced for 5 minutes',
      'Popups off until you turn them back on in Settings'
    ])
  })

  it('says until when it is silenced, and nothing once that has passed', () => {
    expect(app.store.silencedUntilText()).toBe('')
    app.main.tell.changed({ ...app.main.state, silencedUntil: Date.now() + 3_600_000 })
    expect(app.store.silencedUntilText()).toMatch(/\d{1,2}[:.]\d{2}/)
    app.main.tell.changed({ ...app.main.state, silencedUntil: Date.now() - 1 })
    expect([app.store.silencedUntilText(), app.store.isSilenced()]).toEqual(['', false])
  })
})

describe('a request to be added, while notifications are silenced', () => {
  beforeEach(async () => {
    await app.store.init()
    app.main.tell.changed({ ...app.main.state, hasPopups: false })
  })

  it('waits under the bell until it is shown', () => {
    app.main.tell.pairing(holderView('show-code', { code: 'ABC234' }))
    expect(app.store.pairing()).toBeNull()
    expect(app.store.liveRequests()).toHaveLength(1)
    expect(app.store.isBellShown()).toBe(true)
    app.store.toggleBell()
    app.store.showRequest(holderView('show-code', { code: 'ABC234' }))
    expect(app.store.pairing()).toMatchObject({ stage: 'show-code', code: 'ABC234' })
    expect([app.store.requests(), app.store.isBellOpen()]).toEqual([[], false])
  })

  it('stays as a faded row once it ended, until the bell closes', () => {
    app.main.tell.pairing(holderView('show-code'))
    app.main.tell.pairing(holderView('expired'))
    expect(app.store.requests().map((request) => request.stage)).toEqual(['expired'])
    expect(app.store.liveRequests()).toEqual([])
    app.store.toggleBell()
    expect(app.store.isBellOpen()).toBe(true)
    app.store.toggleBell()
    expect([app.store.isBellOpen(), app.store.requests()]).toEqual([false, []])
  })

  it('is cancelled in main when declined from the bell', () => {
    app.main.tell.pairing(holderView('show-code'))
    app.store.declineRequest(holderView('show-code'))
    expect(app.main.asked.at(-1)).toEqual(['cancel', 'request-9'])
    expect(app.store.requests()).toEqual([])
  })

  it('pops up as usual once notifications are shown again', () => {
    app.main.tell.changed({ ...app.main.state, hasPopups: true })
    app.main.tell.pairing(holderView('show-code'))
    expect(app.store.pairing()).toMatchObject({ stage: 'show-code' })
    expect(app.store.requests()).toEqual([])
  })
})

describe('stopping sharing', () => {
  beforeEach(async () => {
    app.main.offers = [offer('o1')]
    await app.store.init()
  })

  it('tells main, reads again what waits, and says it is done', async () => {
    app.main.offers = []
    await app.store.stopSharing(ana)
    expect(app.main.asked.at(-1)).toEqual(['stopSharing', ANA])
    expect(app.store.offers()).toEqual([])
    expect(app.desk.notices).toEqual(['Stopped sharing with Ana. They’ve been told.'])
  })

  it('says nothing when main refuses', async () => {
    app.main.stopRefusal = 'unknown-recipient'
    await app.store.stopSharing(ana)
    expect(app.desk.notices).toEqual([])
    expect(app.store.offers()).toHaveLength(1)
  })

  it('shows who stopped sharing with this computer', () => {
    expect(app.store.revokedBy()).toBeNull()
    app.main.tell.revoked({ fp: ANA, name: 'Ana' })
    expect(app.store.revokedBy()).toEqual({ fp: ANA, name: 'Ana' })
  })
})
