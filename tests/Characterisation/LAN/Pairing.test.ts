import { describe, expect, it } from 'vitest'
import {
  PAIRING_MS,
  type Party,
  type PartyOptions,
  REVEAL_MS,
  party,
  settledTurn,
  wireTo
} from './pairingSubject'
import { confirmCode, formatCode, normalizeCode } from './rulesSubject'

const ANA = 'aa'.repeat(16)
const BEN = 'bb'.repeat(16)
const CAT = 'cc'.repeat(16)
const COMMIT = `${'x'.repeat(43)}=`
const request = (key = `key-${BEN}`, name = 'Ben'): Readonly<Record<string, unknown>> => ({
  type: 'add-request',
  key,
  name,
  commit: COMMIT
})

interface Adding {
  readonly ana: Party
  readonly ben: Party
  readonly started: Readonly<Record<string, unknown>>
  readonly id: string
}

// Ben adds Ana, who holds the code.
async function adding(holder: PartyOptions = {}, benName = 'Ben'): Promise<Adding> {
  const ana = party(ANA, 'Ana', holder)
  const ben = party(BEN, benName, { reaches: ana })
  const started = await ben.add(ANA, 'Ana')
  await settledTurn()
  return { ana, ben, started, id: String(started['id']) }
}

const codeOf = (holder: Party): string => holder.last()?.code ?? ''

async function atConfirm(): Promise<Adding> {
  const pair = await adding()
  await pair.ben.submitCode(pair.id, codeOf(pair.ana))
  await settledTurn()
  return pair
}

describe('the holder refuses a request', () => {
  it('while it is hidden, and the adder sees a lost connection', async () => {
    const { ana, ben, started } = await adding({ isVisible: false })
    expect(started).toHaveProperty('id')
    expect(ben.last()?.stage).toBe('connection-lost')
    expect(ana.events).toEqual([])
    expect(ana.logLines.join('\n')).toMatch(/192\.168\.1\.9 refused: not visible/)
  })

  it('from an address that asked too often', async () => {
    const { ana, ben } = await adding({ isRequestAllowed: false })
    expect(ben.last()?.stage).toBe('connection-lost')
    expect(ana.events).toEqual([])
    expect(ana.logLines.join('\n')).toMatch(/192\.168\.1\.9.*rate-limited/)
  })

  it.each([
    ['its own key', `key-${ANA}`, 'own key'],
    ['a key that does not parse', 'junk', 'unreadable key']
  ])('that carries %s', (_name, key, why) => {
    const ana = party(ANA, 'Ana')
    const wire = wireTo(ana, '192.168.1.66')
    ana.receive(request(key, 'X'), wire)
    expect(wire.seen.isClosed).toBe(true)
    expect(wire.sent).toEqual([])
    expect(ana.events).toEqual([])
    expect(ana.logLines).toEqual([`request from 192.168.1.66 refused: ${why}`])
  })

  it('while it is busy with another, and takes the next once that one is over', () => {
    const ana = party(ANA, 'Ana')
    const first = wireTo(ana, '192.168.1.66')
    ana.receive(request(), first)
    const second = wireTo(ana, '192.168.1.9')
    ana.receive(request(`key-${CAT}`, 'Cat'), second)
    expect(second.seen.isClosed).toBe(true)
    expect(ana.logLines).toEqual(['request from 192.168.1.9 refused: busy with another request'])
    ana.hangUp(first)
    const third = wireTo(ana, '192.168.1.9')
    ana.receive(request(`key-${CAT}`, 'Cat'), third)
    expect(third.sent.map((header) => header['type'])).toEqual(['add-reply'])
  })

  it('a reveal or a result on a connection it does not know', () => {
    const ana = party(ANA, 'Ana')
    const wire = wireTo(ana, '192.168.1.66')
    ana.receive({ type: 'add-reveal', nonce: 'n' }, wire)
    expect(wire.seen.isClosed).toBe(true)
    const other = wireTo(ana, '192.168.1.66')
    ana.receive({ type: 'add-result', result: 'matched' }, other)
    expect(other.seen.isClosed).toBe(true)
    expect(ana.events).toEqual([])
  })

  // The adder committed to its nonce before it saw the holder's.
  it('whose reveal does not keep its commitment, and shows no code', async () => {
    const ana = party(ANA, 'Ana')
    const wire = wireTo(ana, '192.168.1.66')
    ana.receive(request(), wire)
    ana.receive({ type: 'add-reveal', nonce: `${'y'.repeat(43)}=` }, wire)
    await settledTurn()
    expect(ana.last()?.stage).toBe('connection-lost')
    expect(ana.events.some((view) => view.code !== undefined)).toBe(false)
  })

  it('a second reveal, once the code is on screen', async () => {
    const { ana, ben } = await adding()
    const shown = codeOf(ana)
    const wire = wireTo(ana, '192.168.1.66')
    ana.receive({ type: 'add-reveal', nonce: `${'y'.repeat(43)}=` }, wire)
    expect(wire.seen.isClosed).toBe(true)
    expect(codeOf(ana)).toBe(shown)
    expect(ben.last()?.stage).toBe('enter-code')
  })

  // One stalled request must not hold the one holder slot for two minutes.
  it('that never reveals, after ten seconds, without telling the screen', () => {
    const ana = party(ANA, 'Ana')
    const stalled = wireTo(ana, '192.168.1.66')
    ana.receive(request(), stalled)
    ana.runOut(REVEAL_MS)
    expect(stalled.seen.isClosed).toBe(true)
    expect(ana.events).toEqual([])
    const next = wireTo(ana, '192.168.1.9')
    ana.receive(request(), next)
    expect(next.sent.map((header) => header['type'])).toEqual(['add-reply'])
    expect(REVEAL_MS).toBe(10_000)
  })
})

describe('the adder refuses', () => {
  it('to start while it cannot reach the peer, and shows nothing', async () => {
    const fault = Object.assign(new Error('connect ECONNREFUSED'), {
      code: 'ECONNREFUSED',
      address: '192.168.1.1',
      port: 51_000
    })
    const ben = party(BEN, 'Ben', { connectFault: fault })
    expect(await ben.add(ANA, 'Ana')).toEqual({ refusal: 'not-reachable' })
    expect(ben.events).toEqual([])
    expect(ben.logLines).toEqual([
      'add aaaaaaaa: could not connect (ECONNREFUSED 192.168.1.1:51000)'
    ])
  })

  it('logs a fault that names no address by its message', async () => {
    const ben = party(BEN, 'Ben', { connectFault: new Error('gone') })
    await ben.add(ANA, 'Ana')
    expect(ben.logLines).toEqual(['add aaaaaaaa: could not connect (gone)'])
  })

  it('a second add while one is going', async () => {
    const { ben } = await adding()
    expect(await ben.add(CAT, 'Cat')).toEqual({ refusal: 'busy' })
  })

  // The key is the one that was announced, or it is no one's.
  it('a reply that carries a different key than the one it asked for', async () => {
    const ana = party(ANA, 'Ana', { keyText: `key-${CAT}` })
    const ben = party(BEN, 'Ben', { reaches: ana })
    await ben.add(ANA, 'Ana')
    await settledTurn()
    expect(ben.last()?.stage).toBe('connection-lost')
    expect(ben.stored).toEqual([])
    expect(ben.logLines).toEqual(['add aaaaaaaa: unexpected add-reply at connecting from cccccccc'])
  })

  it('a connection that closes before the code step, and says so in the log', async () => {
    const ben = party(BEN, 'Ben', { willCloseAtOnce: true })
    await ben.add(ANA, 'Ana')
    await settledTurn()
    expect(ben.last()?.stage).toBe('connection-lost')
    expect(ben.logLines).toEqual(['add aaaaaaaa: closed before the code step'])
  })

  it.each([
    ['a code for a request that is not there', 'nope'],
    ['a code for a request that is over', null]
  ])('%s', async (_name, id) => {
    const { ana, ben, id: real } = await adding()
    await ben.submitCode(real, 'WRONG1')
    await settledTurn()
    expect(await ben.submitCode(id ?? real, codeOf(ana))).toEqual({ refusal: 'no-request' })
  })

  it('a code typed on the holder, and a confirm pressed on the adder', async () => {
    const { ana, ben, id } = await atConfirm()
    const holderId = ana.last()?.id ?? ''
    expect(await ana.submitCode(holderId, codeOf(ana))).toEqual({ refusal: 'no-request' })
    expect(await ben.confirm(id, true)).toEqual({ refusal: 'no-request' })
    expect(ben.stored).toEqual([])
  })

  it('to cancel or confirm what is not there', async () => {
    const ana = party(ANA, 'Ana')
    expect(ana.cancel('nope')).toEqual({ refusal: 'no-request' })
    expect(await ana.confirm('nope', true)).toEqual({ refusal: 'no-request' })
  })
})

describe('adding someone', () => {
  it('shows the holder the code the adder must type, and never shows it to the adder', async () => {
    const { ana, ben, started } = await adding()
    expect(Object.keys(started)).toEqual(['id'])
    expect(ben.events.map((view) => view.stage)).toEqual(['connecting', 'enter-code'])
    expect(ben.last()).toMatchObject({ role: 'adder', stage: 'enter-code', name: 'Ana', fp: ANA })
    expect(ben.events.some((view) => view.code !== undefined)).toBe(false)
    expect(ana.last()).toMatchObject({ role: 'holder', stage: 'show-code', name: 'Ben', fp: BEN })
    expect(normalizeCode(codeOf(ana))).toBe(codeOf(ana))
    expect(ana.last()?.expiresAt).toBe(1000 + PAIRING_MS)
    expect(PAIRING_MS).toBe(120_000)
  })

  it('a correct code stores nothing yet: both screens show the same confirm code', async () => {
    const { ana, ben, id } = await adding()
    const typed = formatCode(codeOf(ana)).toLowerCase()
    expect(await ben.submitCode(id, typed)).toEqual({ isMatched: true })
    await settledTurn()
    expect([ana.stored, ben.stored]).toEqual([[], []])
    const confirm = confirmCode(typed)
    expect(ben.last()).toMatchObject({ role: 'adder', stage: 'confirming', confirm, name: 'Ana' })
    expect(ana.last()).toMatchObject({ role: 'holder', stage: 'confirm', confirm, name: 'Ben' })
    expect(ana.last()?.code).toBeUndefined()
  })

  it('stores both keys at once when the holder adds', async () => {
    const { ana, ben } = await atConfirm()
    expect(await ana.confirm(ana.last()?.id ?? '', true)).toEqual({})
    await settledTurn()
    expect(ana.stored).toEqual([{ keyText: `key-${BEN}`, keyFp: BEN, label: 'Ben' }])
    expect(ben.stored).toEqual([{ keyText: `key-${ANA}`, keyFp: ANA, label: 'Ana' }])
    expect([ana.last()?.stage, ben.last()?.stage]).toEqual(['added', 'added'])
  })

  it('stores nothing on either side when the holder declines', async () => {
    const { ana, ben } = await atConfirm()
    const holderId = ana.last()?.id ?? ''
    const before = ana.events.length
    expect(await ana.confirm(holderId, false)).toEqual({})
    await settledTurn()
    expect([ana.stored, ben.stored]).toEqual([[], []])
    expect(ben.last()?.stage).toBe('declined')
    expect(ana.events).toHaveLength(before)
    expect(await ana.confirm(holderId, true)).toEqual({ refusal: 'no-request' })
  })

  it('stores nothing when time runs out at the confirm step', async () => {
    const { ana, ben } = await atConfirm()
    ana.runOut(PAIRING_MS)
    await settledTurn()
    expect([ana.stored, ben.stored]).toEqual([[], []])
    expect([ana.last()?.stage, ben.last()?.stage]).toEqual(['expired', 'expired'])
  })

  it('ends on both sides after one wrong code, with nothing stored', async () => {
    const { ana, ben, id } = await adding()
    const wrong = codeOf(ana) === 'K7Q4ZP' ? 'K7Q4ZR' : 'K7Q4ZP'
    expect(await ben.submitCode(id, wrong)).toEqual({ isMatched: false })
    await settledTurn()
    expect(ben.stored).toEqual([])
    expect([ana.last()?.stage, ben.last()?.stage]).toEqual(['mismatch', 'mismatch'])
    expect(await ben.submitCode(id, codeOf(ana))).toEqual({ refusal: 'no-request' })
  })

  it('shows a cancel on the other side, whoever cancelled, and not on their own', async () => {
    const byAdder = await adding()
    const adderEvents = byAdder.ben.events.length
    expect(byAdder.ben.cancel(byAdder.id)).toEqual({})
    await settledTurn()
    expect(byAdder.ana.last()?.stage).toBe('cancelled')
    expect(byAdder.ben.events).toHaveLength(adderEvents)
    const byHolder = await adding()
    byHolder.ana.cancel(byHolder.ana.last()?.id ?? '')
    await settledTurn()
    expect(byHolder.ben.last()?.stage).toBe('cancelled')
  })

  it('shows Code expired on both sides when time runs out, not Connection lost', async () => {
    const { ana, ben } = await adding()
    ana.runOut()
    await settledTurn()
    expect([ana.last()?.stage, ben.last()?.stage]).toEqual(['expired', 'expired'])
  })

  it('shows Connection lost on both sides when sharing is turned off', async () => {
    const { ana, ben } = await adding()
    ana.dropAll()
    await settledTurn()
    expect([ana.last()?.stage, ben.last()?.stage]).toEqual(['connection-lost', 'connection-lost'])
  })

  it('says nothing more of a request that is over', async () => {
    const { ana, ben, id } = await adding()
    ben.cancel(id)
    await settledTurn()
    const [anaEvents, benEvents] = [ana.events.length, ben.events.length]
    ana.runOut()
    ben.runOut()
    ana.dropAll()
    await settledTurn()
    expect([ana.events.length, ben.events.length]).toEqual([anaEvents, benEvents])
  })
})

describe('a hostile network', () => {
  // The name inside a reply is never read: it is whatever a relay wrote there.
  it('cannot rename a key: it is saved under the name the user clicked', async () => {
    const ana = party(ANA, 'Ana')
    const ben = party(BEN, 'Ben', { reaches: ana, relayedName: 'Carol' })
    const started = await ben.add(ANA, 'Ana')
    await settledTurn()
    await ben.submitCode(String(started['id']), codeOf(ana))
    await settledTurn()
    await ana.confirm(ana.last()?.id ?? '', true)
    await settledTurn()
    expect(ben.stored).toEqual([{ keyText: `key-${ANA}`, keyFp: ANA, label: 'Ana' }])
    expect(ben.events.every((view) => view.name === 'Ana')).toBe(true)
  })

  it('cannot dress a name up: direction overrides are dropped from it', async () => {
    const { ana } = await adding({}, '‮Ben​')
    expect(ana.last()?.name).toBe('Ben')
  })

  it('cannot make the adder store on a result the holder never sent', async () => {
    const { ana, ben, id } = await adding()
    const adderEnd = ben.events.length
    ana.receive({ type: 'add-result', result: 'accepted' }, wireTo(ana, '192.168.1.66'))
    await settledTurn()
    expect(ben.stored).toEqual([])
    expect(ben.events).toHaveLength(adderEnd)
    expect(id).not.toBe('')
  })

  it.each([['accepted'], ['declined'], ['nonsense']])(
    'ends the request on a result of %s before the code was matched',
    async (outcome) => {
      const ana = party(ANA, 'Ana')
      const wire = wireTo(ana, '192.168.1.66')
      ana.receive(request(), wire)
      ana.receive({ type: 'add-result', result: outcome }, wire)
      await settledTurn()
      expect(ana.stored).toEqual([])
      expect(ana.last()?.stage).toBe(outcome === 'declined' ? 'declined' : 'cancelled')
    }
  )
})
