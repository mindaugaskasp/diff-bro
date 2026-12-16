import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  ENTRY_LIMITS,
  MAX_PER_SENDER,
  MAX_WAITING,
  SNIPPET_TTL_MS,
  cleanFingerprints,
  deliveryOf,
  deliveryReport,
  digestOf,
  isOfferId,
  isValidEntry,
  offerAt,
  offerSummary,
  offersIn,
  keepOffer,
  newIdentity,
  recipientsFor,
  removeOffer,
  removeOffersFrom,
  signedAck,
  snippetEntry
} from './rulesSubject'

const ANA = 'aa'.repeat(16)
const BEN = 'bb'.repeat(16)
const NOW = 1_700_000_000_000
const WEEK = 7 * 24 * 60 * 60 * 1000
const snippet = (changes: object = {}): object => ({
  kind: 'snippet',
  name: 'Query',
  createdAt: NOW,
  expiresAt: NOW + WEEK,
  snippet: { content: 'select 1', language: 'sql', tags: ['db'] },
  ...changes
})
const diff = (changes: object = {}): object => ({
  kind: 'diff',
  name: 'Before/after',
  createdAt: NOW,
  expiresAt: NOW + WEEK,
  snapshot: { mode: 'paste' },
  ...changes
})

describe('a snippet made ready to send', () => {
  it('lasts a week, with a language and tags whatever was given', () => {
    expect(snippetEntry({ name: 'Query', content: 'select 1' }, NOW)).toEqual({
      kind: 'snippet',
      name: 'Query',
      createdAt: NOW,
      expiresAt: NOW + WEEK,
      snippet: { content: 'select 1', language: 'auto', tags: [] }
    })
    const full = { name: 'Query', content: 'select 1', language: 'sql', tags: ['db'], secret: true }
    expect(snippetEntry(full, NOW)).toEqual(snippet())
    expect(snippetEntry({ name: 'n', content: 'c', tags: 'db' }, NOW)['snippet']).toMatchObject({
      tags: []
    })
    expect(SNIPPET_TTL_MS).toBe(WEEK)
  })
})

describe('an item, sent or received', () => {
  it('is a snippet or a comparison with a name and its two dates', () => {
    expect(isValidEntry(snippet())).toBe(true)
    expect(isValidEntry(diff())).toBe(true)
  })

  it.each([
    [null],
    [undefined],
    ['snippet'],
    [[]],
    [{}],
    [snippet({ kind: 'file' })],
    [snippet({ kind: undefined })],
    [snippet({ name: '' })],
    [snippet({ name: 7 })],
    [snippet({ name: 'x'.repeat(513) })],
    [snippet({ createdAt: 0 })],
    [snippet({ createdAt: '1' })],
    [snippet({ createdAt: 1.5 })],
    [snippet({ expiresAt: -1 })],
    [snippet({ expiresAt: null })],
    [snippet({ snippet: null })],
    [snippet({ snippet: 'select 1' })],
    [snippet({ snippet: { content: 7, language: 'sql', tags: [] } })],
    [snippet({ snippet: { content: 'c', language: 7, tags: [] } })],
    [snippet({ snippet: { content: 'c', language: 'x'.repeat(41), tags: [] } })],
    [snippet({ snippet: { content: 'c', language: 'sql' } })],
    [snippet({ snippet: { content: 'c', language: 'sql', tags: 'db' } })],
    [snippet({ snippet: { content: 'c', language: 'sql', tags: [7] } })],
    [snippet({ snippet: { content: 'c', language: 'sql', tags: ['x'.repeat(41)] } })],
    [
      snippet({
        snippet: { content: 'c', language: 'sql', tags: Array.from({ length: 21 }, () => 't') }
      })
    ],
    [diff({ snapshot: null })],
    [diff({ snapshot: 'text' })],
    [diff({ snapshot: undefined })]
  ])('is refused as %j', (entry) => {
    expect(isValidEntry(entry)).toBe(false)
  })

  it('holds up to its caps', () => {
    expect(ENTRY_LIMITS).toEqual({
      name: 512,
      content: 5 * 1024 * 1024,
      language: 40,
      tags: 20,
      tag: 40
    })
    const atCaps = {
      content: 'x'.repeat(5 * 1024 * 1024),
      language: 'l'.repeat(40),
      tags: Array.from({ length: 20 }, () => 't'.repeat(40))
    }
    expect(isValidEntry(snippet({ name: 'n'.repeat(512), snippet: atCaps }))).toBe(true)
    const over = { ...atCaps, content: 'x'.repeat(5 * 1024 * 1024 + 1) }
    expect(isValidEntry(snippet({ snippet: over }))).toBe(false)
    expect(isValidEntry(snippet({ snippet: { content: '', language: '', tags: [] } }))).toBe(true)
  })

  it('is shown by its name, kind and sender, never its contents', () => {
    const opened = { entry: snippet(), from: 'Ana', fp: ANA }
    expect(offerSummary({ id: 'i1', receivedAt: NOW + 5, sealed: 'x' }, opened)).toEqual({
      id: 'i1',
      kind: 'snippet',
      name: 'Query',
      from: 'Ana',
      fp: ANA,
      receivedAt: NOW + 5,
      expiresAt: NOW + WEEK
    })
  })
})

describe('who an item goes to', () => {
  it.each([[null], [undefined], ['fp'], [7], [{}]])('is no one for %j', (fingerprints) => {
    expect(cleanFingerprints(fingerprints)).toEqual([])
  })

  it('is each fingerprint once, and nothing that is not one', () => {
    const given = [ANA, BEN, ANA, ANA.toUpperCase(), 'short', 7, null, `${ANA}0`, ` ${ANA}`]
    expect(cleanFingerprints(given)).toEqual([ANA, BEN])
  })

  it('is their trusted keys, in the order asked, or no one when any is not trusted', () => {
    const trusted = [
      { fingerprint: BEN, label: 'Ben' },
      { fingerprint: ANA, label: 'Ana' }
    ]
    expect(recipientsFor([ANA, BEN], trusted)).toEqual([trusted[1], trusted[0]])
    expect(recipientsFor([ANA, 'cc'.repeat(16)], trusted)).toBeNull()
    expect(recipientsFor([], trusted)).toEqual([])
  })
})

const ben = newIdentity()
const mallory = newIdentity()
const digest = digestOf(Buffer.from('sealed'))
const sentTo = { signKey: ben.pub.sign, digest }
const ack = (isOk: boolean, reason?: string, key = ben.priv): object => ({
  type: 'item-ack',
  ok: isOk,
  ...(reason === undefined ? {} : { reason }),
  sig: signedAck(key, { kind: 'item', digest, isOk, ...(reason === undefined ? {} : { reason }) })
})

// Anyone can answer on an address: delivery counts only when the recipient signs for it.
describe('what an answer to a sent item comes to', () => {
  it('is delivered when the recipient signed for these bytes', () => {
    expect(deliveryOf(ack(true), sentTo)).toEqual({ isOk: true })
  })

  it('is the reason the recipient gave, when they signed a refusal', () => {
    expect(deliveryOf(ack(false, 'inbox-full'), sentTo)).toEqual({
      isOk: false,
      reason: 'inbox-full'
    })
    expect(deliveryOf(ack(false), sentTo)).toEqual({ isOk: false, reason: 'refused' })
  })

  it.each([[null], [undefined], [{}], [{ type: 'revoke-ack', sig: 'x' }], [{ type: 'item' }]])(
    'is refused for an answer of %j',
    (header) => {
      expect(deliveryOf(header, sentTo)).toEqual({ isOk: false, reason: 'refused' })
    }
  )

  it('is unverified when anyone else signed, or the answer was changed', () => {
    const unverified = { isOk: false, reason: 'unverified' }
    expect(deliveryOf(ack(true, undefined, mallory.priv), sentTo)).toEqual(unverified)
    expect(deliveryOf({ ...ack(false, 'inbox-full'), ok: true }, sentTo)).toEqual(unverified)
    expect(deliveryOf({ ...ack(false, 'inbox-full'), reason: 'bad-item' }, sentTo)).toEqual(
      unverified
    )
    expect(deliveryOf(ack(true), { ...sentTo, digest: digestOf(Buffer.from('other')) })).toEqual(
      unverified
    )
    expect(deliveryOf(ack(true), { ...sentTo, signKey: undefined })).toEqual(unverified)
  })

  it('is reported by the names the user gave, sent and failed apart', () => {
    const trusted = [{ fingerprint: ANA, label: 'Ana (work)' }]
    const deliveries = [
      { fp: ANA, isOk: true },
      { fp: BEN, isOk: false, reason: 'offline' }
    ]
    expect(deliveryReport(deliveries, trusted)).toEqual({
      sent: ['Ana (work)'],
      failed: [{ name: BEN, reason: 'offline' }]
    })
    expect(deliveryReport([], trusted)).toEqual({ sent: [], failed: [] })
  })
})

let inbox = ''

beforeEach(() => {
  inbox = join(mkdtempSync(join(tmpdir(), 'diffbro-lan-inbox-')), 'lan-inbox')
})

afterEach(() => {
  rmSync(join(inbox, '..'), { force: true, recursive: true })
})

const arrival = (index: number, changes: object = {}): Parameters<typeof keepOffer>[1] => ({
  sealed: { ciphertext: Buffer.from(`item ${String(index)}`).toString('base64') },
  fromFp: ANA,
  now: NOW + index,
  ...changes
})
const idOf = (kept: ReturnType<typeof keepOffer>): string => ('id' in kept ? kept.id : '')

describe('the inbox of received items', () => {
  it('names an item by an id that is no path', () => {
    expect(isOfferId('3f2b8c1e-5a4d-4e6f-8a9b-0c1d2e3f4a5b')).toBe(true)
    for (const id of [
      '',
      'x',
      '../lan',
      '3F2B8C1E-5A4D-4E6F-8A9B-0C1D2E3F4A5B',
      'seen',
      7,
      null,
      {}
    ]) {
      expect(isOfferId(id)).toBe(false)
    }
  })

  it('keeps an item as it arrived, by its sender and when', () => {
    const id = idOf(keepOffer(inbox, arrival(1)))
    expect(isOfferId(id)).toBe(true)
    expect(offerAt(inbox, id)).toEqual({
      v: 1,
      id,
      fromFp: ANA,
      receivedAt: NOW + 1,
      sealed: { ciphertext: Buffer.from('item 1').toString('base64') }
    })
    expect(offersIn(inbox)).toHaveLength(1)
    expect(readdirSync(inbox).toSorted()).toEqual([`${id}.json`, `${id}.meta.json`].toSorted())
  })

  it('reads nothing for an id that is not one, or a file that is not an item', () => {
    const id = idOf(keepOffer(inbox, arrival(1)))
    expect(offerAt(inbox, '../lan')).toBeNull()
    expect(offerAt(inbox, id.toUpperCase())).toBeNull()
    expect(offerAt(inbox, '00000000-0000-0000-0000-000000000000')).toBeNull()
    const file = join(inbox, `${id}.json`)
    const kept = offerAt(inbox, id) ?? {}
    for (const broken of [
      { ...kept, id: 'other' },
      { ...kept, fromFp: 'x' },
      { ...kept, sealed: null }
    ]) {
      writeFileSync(file, JSON.stringify(broken))
      expect(offerAt(inbox, id)).toBeNull()
      expect(offersIn(inbox)).toEqual([])
    }
    writeFileSync(file, '{ nope')
    expect(offerAt(inbox, id)).toBeNull()
  })

  it('refuses the same item twice while it waits', () => {
    keepOffer(inbox, arrival(1))
    expect(keepOffer(inbox, arrival(1, { now: NOW + 99, fromFp: BEN }))).toEqual({
      refusal: 'duplicate'
    })
  })

  // An opened or declined item must not come back as a new offer when it is replayed.
  it('refuses an item it already let go of, until that item would have expired', () => {
    const id = idOf(keepOffer(inbox, arrival(1, { expiresAt: NOW + 1000 })))
    removeOffer(inbox, id, NOW + 10)
    expect(offersIn(inbox)).toEqual([])
    expect(keepOffer(inbox, arrival(1, { now: NOW + 999 }))).toEqual({ refusal: 'duplicate' })
    expect(keepOffer(inbox, arrival(1, { now: NOW + 1000 }))).toHaveProperty('id')
  })

  it('holds no more than ten from one sender, and fifty in all', () => {
    for (let index = 0; index < MAX_PER_SENDER; index += 1) keepOffer(inbox, arrival(index))
    expect(keepOffer(inbox, arrival(99))).toEqual({ refusal: 'sender-full' })
    expect(keepOffer(inbox, arrival(99, { fromFp: BEN }))).toHaveProperty('id')
    for (let index = 100; index < 100 + MAX_WAITING; index += 1) {
      keepOffer(inbox, arrival(index, { fromFp: index.toString(16).padStart(32, '0') }))
    }
    expect(offersIn(inbox)).toHaveLength(MAX_WAITING)
    expect(keepOffer(inbox, arrival(999, { fromFp: 'cc'.repeat(16) }))).toEqual({
      refusal: 'inbox-full'
    })
    expect([MAX_PER_SENDER, MAX_WAITING]).toEqual([10, 50])
  })

  it('removes nothing for an id that is not one', () => {
    keepOffer(inbox, arrival(1))
    removeOffer(inbox, '../lan-inbox', NOW)
    removeOffer(inbox, 'seen', NOW)
    expect(offersIn(inbox)).toHaveLength(1)
  })

  it('forgets everything one sender sent, and nothing anyone else did', () => {
    keepOffer(inbox, arrival(1))
    keepOffer(inbox, arrival(2))
    const kept = idOf(keepOffer(inbox, arrival(3, { fromFp: BEN })))
    removeOffersFrom(inbox, ANA)
    expect(offersIn(inbox).map((waiting) => waiting['id'])).toEqual([kept])
  })

  it('is empty before anything arrived', () => {
    expect(offersIn(inbox)).toEqual([])
    expect(offerAt(inbox, '00000000-0000-0000-0000-000000000000')).toBeNull()
  })
})
