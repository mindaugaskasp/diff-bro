import { readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type Identity,
  type Remote,
  add,
  arrive,
  cancel,
  confirm,
  declineOffer,
  hear,
  offers,
  keyTextOf,
  mine,
  newIdentity,
  openOffer,
  pasteCode,
  pendingNotices,
  removeWorld,
  resetWorld,
  sealedBy,
  send,
  sentOn,
  settingsFile,
  silence,
  state,
  stopSharing,
  submitCode,
  toldStates,
  trust,
  trustedOf,
  untilTold,
  update,
  world
} from './lanChannelSubject'
import {
  commitmentOf,
  digestOf,
  isAckValid,
  newNonce,
  pairingCode,
  signedAck,
  signedRevoke
} from './rulesSubject'

type Fields = Readonly<Record<string, unknown>>

const ana = newIdentity()
const mallory = newIdentity()
const ANA = ana.pub.fingerprint
const SELF = mine.pub.fingerprint
const ANA_AT = '192.168.1.9'
const HOUR = 60 * 60 * 1000
const myKey = trustedOf(mine, 'Me')
const anaKey = trustedOf(ana, 'Ana (work)')
const comparison = (changes: object = {}): object => ({
  kind: 'diff',
  name: 'Before/after',
  createdAt: Date.now(),
  expiresAt: Date.now() + HOUR,
  snapshot: { mode: 'paste', pasteLeft: 'a', pasteRight: 'b' },
  ...changes
})
const hearAna = (): void => {
  hear({ fp: ANA, name: 'Ana', address: ANA_AT })
}
const views = (): Fields[] => sentOn('lan:pairing')
const lastView = (): Fields => views().at(-1) ?? {}
// Requests are counted per address, so each case arrives from its own.
const fresh = { address: 20 }
const freshAddress = (): string => {
  fresh.address += 1
  return `192.168.2.${String(fresh.address)}`
}
const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0)
  })

beforeEach(resetWorld)
afterEach(() => {
  vi.useRealTimers()
})
afterAll(removeWorld)

describe('the settings, as the window changes them', () => {
  it.each([
    [null],
    [undefined],
    ['off'],
    [7],
    [[]],
    [{ isEnabled: 'no', isVisible: 0, hasPopups: null, name: 7 }],
    [{ admin: true, silencedUntil: 99, online: false, peers: [] }]
  ])('are left as they were by a change of %j', async (patch) => {
    const before = await state()
    expect(await update(patch)).toEqual(before)
  })

  it('take a name trimmed and cut to 64 characters, and never an empty one', async () => {
    expect((await update({ name: `  ${'x'.repeat(100)}  ` })).name).toBe('x'.repeat(64))
    expect((await update({ name: '   ' })).name).not.toBe('')
  })

  // The file keeps the names it has always had.
  it('are kept on disk, under the names the file has always had', async () => {
    await update({ isVisible: false, name: 'Ana’s Mac' })
    expect(JSON.parse(readFileSync(settingsFile, 'utf8'))).toEqual({
      enabled: true,
      visible: false,
      popups: true,
      silencedUntil: 0,
      name: 'Ana’s Mac'
    })
  })

  it('close the listener when sharing is turned off, and open it again when turned on', async () => {
    expect(await update({ isEnabled: false })).toMatchObject({ isEnabled: false, isOnline: false })
    expect(world.isListening).toBe(false)
    expect(await update({ isEnabled: true })).toMatchObject({ isEnabled: true, isOnline: true })
    expect(world.isListening).toBe(true)
  })

  it('tell every window, a moment later, what now holds', async () => {
    world.sent.length = 0
    await update({ isVisible: false })
    await untilTold('lan:changed')
    expect(toldStates().at(-1)).toEqual(await state())
  })
})

describe('silencing notifications', () => {
  it('holds for the minutes chosen, until they are turned back on', async () => {
    const before = Date.now()
    const silenced = await silence(5)
    expect(silenced.silencedUntil).toBeGreaterThanOrEqual(before + 300_000)
    expect(silenced.hasPopups).toBe(true)
    expect(await update({ hasPopups: true })).toMatchObject({ hasPopups: true, silencedUntil: 0 })
  })

  it('turns them off for good when asked to', async () => {
    expect(await silence('forever')).toMatchObject({ hasPopups: false, silencedUntil: 0 })
  })

  it.each([[2], ['5'], ['always'], [null], [undefined], [{}]])(
    'changes nothing for a choice of %j',
    async (choice) => {
      const before = await state()
      expect(await silence(choice)).toEqual(before)
    }
  )
})

describe('the computers seen', () => {
  // Names and fingerprints only: the window never sees an address or a port.
  it('are listed by name and fingerprint, and a trusted one by the name the user gave', async () => {
    hearAna()
    const stranger = (await state()).peers.find((peer) => peer.fp === ANA)
    expect(stranger).toEqual({ fp: ANA, name: 'Ana', version: 2, isTrusted: false })
    await trust(anaKey)
    const known = (await state()).peers.find((peer) => peer.fp === ANA)
    expect(known).toEqual({ fp: ANA, name: 'Ana (work)', version: 2, isTrusted: true })
    expect(JSON.stringify(await state())).not.toContain(ANA_AT)
  })
})

// The other computer, as it answers what this one sends while adding it.
function holderAt(holder: Identity, options: { name?: string; verdict?: string } = {}): Remote {
  const nonce = newNonce()
  return ({ header }, dialled) => {
    if (header['type'] === 'add-request') {
      dialled.reply({
        type: 'add-reply',
        key: keyTextOf(holder),
        name: options.name ?? 'Ana',
        nonce
      })
    }
    if (header['type'] === 'add-result' && header['result'] === 'matched') {
      dialled.reply({ type: 'add-result', result: options.verdict ?? 'accepted' })
    }
  }
}

interface Exchanged {
  readonly holder: Identity
  readonly holderNonce: unknown
  readonly adderNonce: unknown
  readonly adderFp?: string
}

function codeFrom({ holder, holderNonce, adderNonce, adderFp = SELF }: Exchanged): string {
  return pairingCode({
    holderFp: holder.pub.fingerprint,
    adderFp,
    holderNonce: String(holderNonce),
    adderNonce: String(adderNonce)
  })
}

const dialledOf = (type: string): Fields | undefined =>
  world.dialled.find(({ header }) => header['type'] === type)?.header

// What the code is, worked out as the other computer would from what crossed the wire.
async function startedAdd(options?: {
  name?: string
  verdict?: string
}): Promise<{ id: string; code: string }> {
  world.dialled.length = 0
  hearAna()
  const holder = holderAt(ana, options)
  const replies: Fields[] = []
  world.remotes.set(ANA_AT, (frame, dialled) => {
    holder(frame, {
      ...dialled,
      reply: (answer): void => {
        replies.push(answer)
        dialled.reply(answer)
      }
    })
  })
  const started = await add(ANA)
  await settle()
  await settle()
  const adderNonce = dialledOf('add-reveal')?.['nonce']
  const code = codeFrom({ holder: ana, holderNonce: replies[0]?.['nonce'], adderNonce })
  return { id: String(started['id']), code }
}

describe('adding someone, from this computer', () => {
  it.each([[undefined], [null], [7], ['x'], [ANA.toUpperCase()], [`${ANA}0`], [{ fp: ANA }]])(
    'refuses a fingerprint of %j',
    async (fingerprint) => {
      expect(await add(fingerprint)).toEqual({ refusal: 'not-reachable' })
      expect(world.dialled).toEqual([])
    }
  )

  it('refuses someone who is not on the network, or who does not answer', async () => {
    expect(await add(ANA)).toEqual({ refusal: 'not-reachable' })
    hearAna()
    expect(await add(ANA)).toEqual({ refusal: 'not-reachable' })
    expect(views()).toEqual([])
  })

  it.each([
    ['a code', (): Promise<Fields> => submitCode(7, 'ABC234')],
    ['a code that is not text', (): Promise<Fields> => submitCode('id', 7)],
    ['a code for no request', (): Promise<Fields> => submitCode('id', 'ABC234')],
    ['a cancel', (): Promise<Fields> => cancel(null)],
    ['a cancel of no request', (): Promise<Fields> => cancel('id')],
    ['a confirm', (): Promise<Fields> => confirm({}, true)],
    ['a confirm of no request', (): Promise<Fields> => confirm('id', true)]
  ])('refuses %s that names nothing', async (_name, ask) => {
    expect(await ask()).toEqual({ refusal: 'no-request' })
  })

  it('sends its own key and the name it goes by, and a commitment, never its nonce', async () => {
    await update({ name: 'My Mac' })
    await startedAdd()
    const request = dialledOf('add-request')
    expect(request).toEqual({
      type: 'add-request',
      key: keyTextOf(mine),
      name: 'My Mac',
      commit: commitmentOf(String(dialledOf('add-reveal')?.['nonce']))
    })
    expect(lastView()).toMatchObject({ role: 'adder', stage: 'enter-code', fp: ANA, name: 'Ana' })
    expect(lastView()['code']).toBeUndefined()
  })

  it('trusts the key once the holder accepts, under the name it was listed by', async () => {
    const { id, code } = await startedAdd({ name: 'Carol' })
    expect(await submitCode(id, code)).toEqual({ isMatched: true })
    await untilTold('lan:changed')
    expect(world.trusted).toMatchObject([
      { fingerprint: ANA, label: 'Ana', sign: ana.pub.sign, box: ana.pub.box }
    ])
    expect(lastView()).toMatchObject({ stage: 'added', name: 'Ana' })
  })

  it('adds a few characters of the key to a name another key already wears', async () => {
    world.takenNames = ['Ana']
    const { id, code } = await startedAdd()
    await submitCode(id, code)
    await untilTold('lan:changed')
    expect(world.trusted.map((known) => known.label)).toEqual([`Ana (${ANA.slice(0, 4)})`])
  })

  it('trusts no one after a wrong code, a decline, or a cancel', async () => {
    const wrong = await startedAdd()
    const other = wrong.code === 'K7Q4ZP' ? 'K7Q4ZR' : 'K7Q4ZP'
    expect(await submitCode(wrong.id, other)).toEqual({ isMatched: false })
    expect(lastView()['stage']).toBe('mismatch')
    const declined = await startedAdd({ verdict: 'declined' })
    await submitCode(declined.id, declined.code)
    await settle()
    expect(lastView()['stage']).toBe('declined')
    const cancelled = await startedAdd()
    expect(await cancel(cancelled.id)).toEqual({})
    expect(world.trusted).toEqual([])
  })

  it('ends a request when sharing is turned off', async () => {
    await startedAdd()
    await update({ isEnabled: false })
    expect(lastView()['stage']).toBe('connection-lost')
  })
})

describe('a pairing code on the clipboard', () => {
  // Main reads the clipboard and answers only a code-shaped value.
  it('is pasted when it is one, and nothing else ever is', async () => {
    world.clipboard = ' abc-234 '
    expect(await pasteCode()).toEqual({ code: 'ABC234' })
    for (const text of ['my password', 'ABC2345', '']) {
      world.clipboard = text
      expect(await pasteCode()).toEqual({ refusal: 'no-code' })
    }
  })
})

const requestFrom = (identity: Identity, nonce: string, name = 'Ana'): Fields => ({
  type: 'add-request',
  key: keyTextOf(identity),
  name,
  commit: commitmentOf(nonce)
})

describe('being added, by another computer', () => {
  it('answers with its own key, shows the code, and trusts the adder only once confirmed', async () => {
    const nonce = newNonce()
    const wire = arrive(requestFrom(ana, nonce), null, freshAddress())
    expect(wire.sent[0]).toMatchObject({ type: 'add-reply', key: keyTextOf(mine), name: 'Me' })
    arrive({ type: 'add-reveal', nonce }, null, wire)
    expect(lastView()).toMatchObject({
      role: 'holder',
      stage: 'show-code',
      fp: ANA,
      name: 'Ana',
      code: codeFrom({
        holder: mine,
        holderNonce: wire.sent[0]?.['nonce'],
        adderNonce: nonce,
        adderFp: ANA
      })
    })
    arrive({ type: 'add-result', result: 'matched' }, null, wire)
    expect(lastView()['stage']).toBe('confirm')
    expect(world.trusted).toEqual([])
    expect(await confirm(lastView()['id'], true)).toEqual({})
    expect(world.trusted).toMatchObject([{ fingerprint: ANA, label: 'Ana', sign: ana.pub.sign }])
    expect(wire.sent.at(-1)).toEqual({ type: 'add-result', result: 'accepted' })
  })

  it('trusts no one when the user declines, and anything but true is a decline', async () => {
    const nonce = newNonce()
    const wire = arrive(requestFrom(ana, nonce), null, freshAddress())
    arrive({ type: 'add-reveal', nonce }, null, wire)
    arrive({ type: 'add-result', result: 'matched' }, null, wire)
    expect(await confirm(lastView()['id'], 'yes')).toEqual({})
    expect(world.trusted).toEqual([])
    expect(wire.sent.at(-1)).toEqual({ type: 'add-result', result: 'declined' })
  })

  it('drops a request while it is hidden, or while sharing is off', async () => {
    await update({ isVisible: false })
    const hidden = arrive(requestFrom(ana, newNonce()), null, freshAddress())
    expect([hidden.seen.isDestroyed, hidden.sent]).toEqual([true, []])
    expect(views()).toEqual([])
  })

  it('drops a request that carries its own key, or no key at all', () => {
    for (const key of [keyTextOf(mine), 'dbk1:junk', 'junk']) {
      const wire = arrive({ ...requestFrom(ana, newNonce()), key }, null, freshAddress())
      expect([wire.seen.isDestroyed, wire.sent]).toEqual([true, []])
    }
  })

  // Three a minute from one address, counted before the key is even read.
  it('takes three requests a minute from one address, and no more', () => {
    for (let index = 0; index < 3; index += 1) {
      arrive({ ...requestFrom(ana, newNonce()), key: 'junk' }, null, '192.168.1.77')
    }
    const fourth = arrive(requestFrom(ana, newNonce()), null, '192.168.1.77')
    expect([fourth.seen.isDestroyed, fourth.sent]).toEqual([true, []])
    expect(world.logged.at(-1)).toBe('request from 192.168.1.77 refused: rate-limited')
    const elsewhere = arrive(requestFrom(ana, newNonce()), null, '192.168.1.78')
    expect(elsewhere.sent[0]).toMatchObject({ type: 'add-reply' })
    elsewhere.hangUp()
  })
})

// The recipient, as it answers an item it is sent.
function recipientAt(
  holder: Identity,
  verdict: { isOk: boolean; reason?: string; signer?: Identity }
): Remote {
  return ({ body }, dialled) => {
    const { signer = holder, ...acked } = verdict
    const digest = digestOf(body ?? Buffer.alloc(0))
    const sig = signedAck(signer.priv, { kind: 'item', digest, ...acked })
    const { isOk, reason } = acked
    dialled.reply({ type: 'item-ack', ok: isOk, ...(reason === undefined ? {} : { reason }), sig })
  }
}

const toAna = (changes: object = {}): object => ({ fps: [ANA], diff: comparison(), ...changes })

describe('sending an item', () => {
  beforeEach(async () => {
    await trust(anaKey)
    hearAna()
  })

  it.each([
    [null],
    [undefined],
    ['send'],
    [{}],
    [{ fps: [ANA] }],
    [toAna({ fps: [] })],
    [toAna({ fps: 'everyone' })],
    [toAna({ fps: ['not a fingerprint'] })],
    [toAna({ diff: comparison({ name: '' }) })],
    [toAna({ diff: comparison({ snapshot: null }) })],
    [toAna({ diff: comparison({ expiresAt: Date.now() - 1 }) })],
    [toAna({ diff: comparison({ expiresAt: Date.now() + 8 * 24 * HOUR }) })],
    [toAna({ diff: undefined, snippet: { id: 's1', name: '', content: 'c' } })]
  ])('refuses %j, and dials no one', async (request) => {
    expect(await send(request)).toEqual({ refusal: 'bad-request' })
    expect(world.dialled).toEqual([])
  })

  // A secret snippet's promise is that its contents land nowhere readable.
  it('refuses a secret snippet, and one it cannot check', async () => {
    world.snippetStore = JSON.stringify({ entries: [{ id: 's1', secret: true }, { id: 's2' }] })
    const snippet = { id: 's1', name: 'Token', content: 'hunter2' }
    expect(await send({ fps: [ANA], snippet })).toEqual({ refusal: 'secret' })
    expect(await send({ fps: [ANA], snippet: { ...snippet, id: 7 } })).toEqual({
      refusal: 'secret'
    })
    expect(world.dialled).toEqual([])
  })

  it('refuses when anyone it is for is not trusted', async () => {
    const stranger = newIdentity().pub.fingerprint
    expect(await send(toAna({ fps: [ANA, stranger] }))).toEqual({ refusal: 'unknown-recipient' })
    expect(world.dialled).toEqual([])
  })

  it('counts it delivered only when the recipient signed for exactly what was sent', async () => {
    world.remotes.set(ANA_AT, recipientAt(ana, { isOk: true }))
    expect(await send(toAna())).toEqual({ sent: ['Ana (work)'], failed: [] })
    expect(world.dialled).toHaveLength(1)
    expect(world.dialled[0]?.header).toEqual({ type: 'item', fp: SELF })
    expect(String(world.dialled[0]?.body)).not.toContain('Before/after')
  })

  it('sends a snippet as an item that lasts a week', async () => {
    world.snippetStore = JSON.stringify({ entries: [{ id: 's2' }] })
    world.remotes.set(ANA_AT, recipientAt(ana, { isOk: true }))
    const snippet = { id: 's2', name: 'Query', content: 'select 1', language: 'sql', tags: ['db'] }
    expect(await send({ fps: [ANA], snippet })).toEqual({ sent: ['Ana (work)'], failed: [] })
  })

  it.each([
    ['the recipient signed a refusal', { isOk: false, reason: 'inbox-full' }, 'inbox-full'],
    ['someone else signed the answer', { isOk: true, signer: mallory }, 'unverified']
  ])('says why when %s', async (_name, verdict, reason) => {
    world.remotes.set(ANA_AT, recipientAt(ana, verdict))
    expect(await send(toAna())).toEqual({ sent: [], failed: [{ name: 'Ana (work)', reason }] })
  })

  it('says a recipient is offline when it is not on the network, or does not answer', async () => {
    const offline = { sent: [], failed: [{ name: 'Ana (work)', reason: 'offline' }] }
    expect(await send(toAna())).toEqual(offline)
    await update({ isEnabled: false })
    await update({ isEnabled: true })
    expect(await send(toAna())).toEqual(offline)
  })

  it('says so when the recipient hangs up, or answers with something else', async () => {
    world.remotes.set(ANA_AT, (_frame, dialled) => {
      dialled.hangUp()
    })
    expect(await send(toAna())).toEqual({
      sent: [],
      failed: [{ name: 'Ana (work)', reason: 'closed' }]
    })
    world.remotes.set(ANA_AT, (_frame, dialled) => {
      dialled.reply({ type: 'revoke-ack', sig: 'x' })
    })
    expect(await send(toAna())).toEqual({
      sent: [],
      failed: [{ name: 'Ana (work)', reason: 'refused' }]
    })
  })

  it('gives up on a recipient that says nothing for thirty seconds', async () => {
    world.remotes.set(ANA_AT, () => undefined)
    vi.useFakeTimers()
    const sending = send(toAna())
    await vi.advanceTimersByTimeAsync(29_999)
    expect(world.dialled).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(await sending).toEqual({ sent: [], failed: [{ name: 'Ana (work)', reason: 'timeout' }] })
  })
})

const fromAna = (entry: object = comparison()): Buffer => sealedBy(ana, [myKey], entry)
const sealedHeader = { type: 'item', fp: ANA }
const ackOf = (wire: { sent: Fields[] }): Fields => wire.sent[0] ?? {}
const isSignedByMe = (body: Buffer, ack: Fields): boolean => {
  const reason = typeof ack['reason'] === 'string' ? { reason: ack['reason'] } : {}
  const acked = { kind: 'item', digest: digestOf(body), isOk: ack['ok'] === true, ...reason }
  return isAckValid(mine.pub.sign, acked, ack['sig'])
}

describe('receiving an item', () => {
  beforeEach(async () => {
    await trust(anaKey)
  })

  it('drops a sender it does not trust before reading what they send', async () => {
    await trust()
    const wire = arrive(sealedHeader, fromAna())
    expect([wire.seen.isDestroyed, wire.sent]).toEqual([true, []])
    expect(await offers()).toEqual([])
  })

  it('keeps it, signs for exactly the bytes it got, and tells every window', async () => {
    const body = fromAna()
    const wire = arrive(sealedHeader, body)
    await untilTold('lan:itemArrived')
    expect(ackOf(wire)).toMatchObject({ type: 'item-ack', ok: true })
    expect(isSignedByMe(body, ackOf(wire))).toBe(true)
    expect(wire.seen.isClosed).toBe(true)
    const [told] = sentOn('lan:itemArrived')
    expect(told).toMatchObject({ kind: 'diff', name: 'Before/after', from: 'Ana (work)', fp: ANA })
    expect(await offers()).toEqual([told])
    expect(JSON.stringify(told)).not.toContain('pasteLeft')
  })

  it('signs a refusal for bytes that are no item, so the sender can tell it from a hijack', async () => {
    const body = Buffer.from('{ nope')
    const wire = arrive(sealedHeader, body)
    await vi.waitFor(() => {
      expect(wire.sent).toHaveLength(1)
    })
    expect(ackOf(wire)).toMatchObject({ type: 'item-ack', ok: false, reason: 'bad-item' })
    expect(isSignedByMe(body, ackOf(wire))).toBe(true)
    expect(await offers()).toEqual([])
  })

  it('drops an item with no body at all', () => {
    const wire = arrive(sealedHeader, null)
    expect([wire.seen.isDestroyed, wire.sent]).toEqual([true, []])
  })

  // A header naming a sender is no proof of who sealed what follows.
  it.each([
    [
      'sealed by someone else under a trusted name',
      (): Buffer => sealedBy(mallory, [myKey], comparison())
    ],
    [
      'sealed for someone else',
      (): Buffer => sealedBy(ana, [trustedOf(mallory, 'M')], comparison())
    ],
    ['that is no snippet or comparison', (): Buffer => fromAna({ kind: 'file', name: 'x' })],
    ['that has already expired', (): Buffer => fromAna(comparison({ expiresAt: Date.now() - 1 }))]
  ])('refuses an item %s', async (_name, sealed) => {
    const wire = arrive(sealedHeader, sealed())
    await vi.waitFor(() => {
      expect(wire.sent).toHaveLength(1)
    })
    expect(ackOf(wire)).toMatchObject({ ok: false, reason: 'bad-item' })
    expect(sentOn('lan:itemArrived')).toEqual([])
  })

  it('refuses the same item twice', async () => {
    const body = fromAna()
    arrive(sealedHeader, body)
    await untilTold('lan:itemArrived')
    const again = arrive(sealedHeader, body)
    await vi.waitFor(() => {
      expect(again.sent).toHaveLength(1)
    })
    expect(ackOf(again)).toMatchObject({ ok: false, reason: 'duplicate' })
    expect(await offers()).toHaveLength(1)
  })

  it('opens an item once, and hands over what was sealed with who sealed it', async () => {
    arrive(sealedHeader, fromAna())
    await untilTold('lan:itemArrived')
    const [waiting] = await offers()
    const opened = await openOffer(waiting?.['id'])
    expect(opened).toMatchObject({
      entry: { kind: 'diff', name: 'Before/after', snapshot: { pasteLeft: 'a' } },
      from: 'Ana (work)',
      fp: ANA
    })
    expect(await openOffer(waiting?.['id'])).toEqual({ refusal: 'gone' })
    expect(await offers()).toEqual([])
  })

  it.each([['nope'], ['../lan'], [7], [null]])('opens nothing for an id of %j', async (id) => {
    expect(await openOffer(id)).toEqual({ refusal: 'gone' })
  })

  it('forgets a declined item, tells every window, and does not take it again', async () => {
    const body = fromAna()
    arrive(sealedHeader, body)
    await untilTold('lan:itemArrived')
    const [waiting] = await offers()
    await declineOffer(waiting?.['id'])
    expect(await offers()).toEqual([])
    expect(sentOn('lan:itemsChanged')).toHaveLength(1)
    const again = arrive(sealedHeader, body)
    await vi.waitFor(() => {
      expect(again.sent).toHaveLength(1)
    })
    expect(ackOf(again)).toMatchObject({ ok: false, reason: 'duplicate' })
  })

  it('lets go of what waits from someone who is no longer trusted', async () => {
    arrive(sealedHeader, fromAna())
    await untilTold('lan:itemArrived')
    await trust()
    expect(await offers()).toEqual([])
    await trust(anaKey)
    expect(await offers()).toEqual([])
  })

  // Charging a sender's allowance before the signature would let anyone silence them.
  it('does not let forged frames in a trusted name use up that sender’s allowance', async () => {
    for (let index = 0; index < 12; index += 1) {
      arrive(sealedHeader, Buffer.from(`forged ${String(index)}`), '192.168.1.66')
    }
    const genuine = arrive(sealedHeader, fromAna(), ANA_AT)
    await untilTold('lan:itemArrived')
    expect(ackOf(genuine)).toMatchObject({ ok: true })
  })

  it('cuts off one address that floods, before reading anything more', async () => {
    const flood = Array.from({ length: 31 }, (_unused, index) =>
      arrive(sealedHeader, Buffer.from(`flood ${String(index)}`), '192.168.1.67')
    )
    await vi.waitFor(() => {
      expect(flood[29]?.sent).toHaveLength(1)
    })
    expect(flood[30]?.seen.isDestroyed).toBe(true)
    expect(flood[30]?.sent).toEqual([])
  })
})

// The other computer, as it answers a notice that sharing stopped.
function noticedAt(holder: Identity, signer: Identity = holder): Remote {
  return ({ header }, dialled) => {
    const digest = digestOf(Buffer.from(String(header['sig'])))
    const sig = signedAck(signer.priv, { kind: 'revoke', digest, isOk: true })
    dialled.reply({ type: 'revoke-ack', sig })
  }
}

const pending = pendingNotices

describe('stopping sharing with someone', () => {
  beforeEach(async () => {
    await trust(anaKey)
  })

  it.each([[undefined], [7], ['x'], [ANA.toUpperCase()], [mallory.pub.fingerprint]])(
    'refuses a fingerprint of %j',
    async (fingerprint) => {
      expect(await stopSharing(fingerprint)).toEqual({ refusal: 'unknown-recipient' })
      expect(world.trusted).toHaveLength(1)
    }
  )

  it('ends the trust, forgets what they sent, and tells them with a signed notice', async () => {
    arrive(sealedHeader, fromAna())
    await untilTold('lan:itemArrived')
    hearAna()
    world.remotes.set(ANA_AT, noticedAt(ana))
    expect(await stopSharing(ANA)).toEqual({ name: 'Ana (work)' })
    expect(world.trusted).toEqual([])
    expect(await offers()).toEqual([])
    expect(sentOn('lan:itemsChanged')).toHaveLength(1)
    const notice = world.dialled.at(-1)?.header ?? {}
    expect(notice).toMatchObject({ type: 'revoke', fp: SELF })
    expect(Object.keys(notice).toSorted()).toEqual(['at', 'fp', 'sig', 'type'])
    expect(pending()).toEqual({})
  })

  // Anyone can answer on an address: a notice counts as delivered only when signed for.
  it.each([
    ['they are not on the network', (): void => undefined],
    [
      'someone else answers for them',
      (): void => {
        hearAna()
        world.remotes.set(ANA_AT, noticedAt(ana, mallory))
      }
    ],
    [
      'they hang up',
      (): void => {
        hearAna()
        world.remotes.set(ANA_AT, (_frame, dialled) => {
          dialled.hangUp()
        })
      }
    ]
  ])('keeps the notice for later when %s', async (_name, arrange) => {
    arrange()
    expect(await stopSharing(ANA)).toEqual({ name: 'Ana (work)' })
    expect(world.trusted).toEqual([])
    expect(Object.keys(pending())).toEqual([ANA])
  })

  it('delivers a kept notice when they are next seen, and keeps it if that fails too', async () => {
    await stopSharing(ANA)
    hearAna()
    await settle()
    expect(Object.keys(pending())).toEqual([ANA])
    world.remotes.set(ANA_AT, noticedAt(ana))
    await update({ isEnabled: false })
    await update({ isEnabled: true })
    hearAna()
    await vi.waitFor(() => {
      expect(pending()).toEqual({})
    })
  })
})

// A notice as another computer signs it for this one.
function noticeMadeBy(signer: Identity): Fields {
  const signing = {
    priv: signer.priv,
    fp: signer.pub.fingerprint,
    recipient: SELF,
    when: Date.now()
  }
  return { ...signedRevoke(signing) }
}

describe('being told someone stopped sharing', () => {
  it('signs for a notice from someone trusted, and tells every window who', async () => {
    await trust(anaKey)
    const theirs = noticeMadeBy(ana)
    const wire = arrive(theirs)
    await untilTold('lan:revoked')
    expect(sentOn('lan:revoked')).toEqual([{ fp: ANA, name: 'Ana (work)' }])
    const acked = {
      kind: 'revoke',
      digest: digestOf(Buffer.from(String(theirs['sig']))),
      isOk: true
    }
    expect(wire.sent).toHaveLength(1)
    expect(isAckValid(mine.pub.sign, acked, wire.sent[0]?.['sig'])).toBe(true)
    expect(wire.seen.isClosed).toBe(true)
  })

  it('says nothing to a notice from someone it does not trust, or one that was changed', async () => {
    const theirs = noticeMadeBy(ana)
    const untrusted = arrive(theirs)
    await trust(anaKey)
    const changed = arrive({ ...theirs, at: Number(theirs['at']) + 1 })
    await settle()
    for (const wire of [untrusted, changed]) {
      expect([wire.sent, wire.seen.isClosed]).toEqual([[], true])
    }
    expect(sentOn('lan:revoked')).toEqual([])
  })
})

describe('what a change of trust sets off', () => {
  it('tells every window after someone is added, and after sharing with them stops', async () => {
    const nonce = newNonce()
    const wire = arrive(requestFrom(ana, nonce), null, freshAddress())
    arrive({ type: 'add-reveal', nonce }, null, wire)
    arrive({ type: 'add-result', result: 'matched' }, null, wire)
    const { id } = lastView()
    world.sent.length = 0
    await confirm(id, true)
    await untilTold('lan:changed')
    world.sent.length = 0
    await stopSharing(ANA)
    await untilTold('lan:changed')
    expect(
      toldStates()
        .at(-1)
        ?.peers.some((peer) => peer.isTrusted)
    ).toBe(false)
  })

  it('ends sharing with the one named, and no one else', async () => {
    const ben = newIdentity()
    await trust(trustedOf(ben, 'Ben'), anaKey)
    expect(await stopSharing(ANA)).toEqual({ name: 'Ana (work)' })
    expect(world.trusted.map((known) => known.label)).toEqual(['Ben'])
    expect(await stopSharing(`f${ANA}`)).toEqual({ refusal: 'unknown-recipient' })
  })

  it('keeps a notice the other side answered with the wrong kind of frame, or not at all', async () => {
    await trust(anaKey)
    hearAna()
    world.remotes.set(ANA_AT, ({ header }, dialled) => {
      const digest = digestOf(Buffer.from(String(header['sig'])))
      const sig = signedAck(ana.priv, { kind: 'revoke', digest, isOk: true })
      dialled.reply({ type: 'item-ack', ok: true, sig })
    })
    await stopSharing(ANA)
    expect(Object.keys(pending())).toEqual([ANA])
    await trust(anaKey)
    hearAna()
    world.remotes.set(ANA_AT, () => undefined)
    vi.useFakeTimers()
    const stopping = stopSharing(ANA)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await stopping).toEqual({ name: 'Ana (work)' })
    expect(Object.keys(pending())).toEqual([ANA])
  })
})

describe('a request that is going', () => {
  it('goes on through a change of name, and ends only when sharing is turned off', async () => {
    const { id, code } = await startedAdd()
    await update({ name: 'Renamed' })
    await update({ isVisible: false })
    expect(lastView()['stage']).toBe('enter-code')
    expect(await submitCode(id, 7)).toEqual({ refusal: 'no-request' })
    expect(await cancel(7)).toEqual({ refusal: 'no-request' })
    expect(await confirm(7, true)).toEqual({ refusal: 'no-request' })
    expect(await submitCode(id, code)).toEqual({ isMatched: true })
  })

  it('ends as a lost connection when the other side hangs up', () => {
    const nonce = newNonce()
    const wire = arrive(requestFrom(ana, nonce), null, freshAddress())
    arrive({ type: 'add-reveal', nonce }, null, wire)
    expect(lastView()['stage']).toBe('show-code')
    wire.hangUp()
    expect(lastView()['stage']).toBe('connection-lost')
  })

  it('refuses a fingerprint with anything before it', async () => {
    hearAna()
    expect(await add(`f${ANA}`)).toEqual({ refusal: 'not-reachable' })
  })

  it('logs each computer it first hears, by a few characters of its key', () => {
    hearAna()
    expect(world.logged).toContain(
      `peer ${ANA.slice(0, 8)} at ${ANA_AT}:5000 (named none, sent from ${ANA_AT})`
    )
  })
})

describe('a new identity key', () => {
  // Pairing, announcements and notices all use the key sharing started with.
  it('restarts sharing under it, and an unchanged one restarts nothing', async () => {
    const opened = world.listens
    world.identityChanged?.()
    await settle()
    expect(world.listens).toBe(opened)
    world.identity = newIdentity()
    world.identityChanged?.()
    await vi.waitFor(() => {
      expect(world.listens).toBe(opened + 1)
    })
    world.identity = mine
    world.identityChanged?.()
    await vi.waitFor(() => {
      expect(world.listens).toBe(opened + 2)
    })
  })
})
