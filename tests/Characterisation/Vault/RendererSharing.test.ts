import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type World, openWorld } from './rendererSubject'

const START = 1_765_400_000_000
const HOUR_MS = 3_600_000
const WEEK_MS = 168 * HOUR_MS
const PAYLOAD = { mode: 'paste', pasteLeft: 'secret left', pasteRight: 'secret right' }
const ANA = 'a'.repeat(32)
const BEN = 'b'.repeat(32)
const world: { app: World } = { app: openWorld() }

const draft = { name: 'draft', ttlHours: 1, snapshot: PAYLOAD, tags: ['release', 'imported'] }
const sent = { name: 'sent', snapshot: PAYLOAD, createdAt: START - 1000, expiresAt: START + 1000 }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(START)
  world.app = openWorld()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('what Sharing is given to seal', () => {
  it('is a timed diff with its own times, so both copies die together', async () => {
    const { store } = world.app
    const id = (await store.save('timed', 8, PAYLOAD, ['release'])) ?? ''
    vi.setSystemTime(START + 5000)
    expect(await store.entryForShare(id)).toEqual({
      name: 'timed',
      createdAt: START,
      expiresAt: START + 8 * HOUR_MS,
      snapshot: PAYLOAD,
      tags: ['release']
    })
  })

  it('is a kept diff with a fresh week from now: a sealed file must expire', async () => {
    const { store } = world.app
    const id = (await store.save('kept', null, PAYLOAD)) ?? ''
    vi.setSystemTime(START + 5000)
    expect(await store.entryForShare(id)).toMatchObject({
      createdAt: START + 5000,
      expiresAt: START + 5000 + WEEK_MS
    })
    expect(store.entries()[0]?.expiresAt).toBeNull()
  })

  it('never carries the local tag for a received diff, or who else it was sent to', async () => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD, ['release', 'imported'])) ?? ''
    store.recordShare(id, [ANA])
    const sealable = await store.entryForShare(id)
    expect(sealable?.['tags']).toEqual(['release'])
    expect(Object.keys(sealable ?? {}).toSorted()).toEqual([
      'createdAt',
      'expiresAt',
      'name',
      'snapshot',
      'tags'
    ])
  })

  it('is nothing for a diff that is gone, has expired, or cannot be opened', async () => {
    const { store, main } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    expect(await store.entryForShare('gone')).toBeNull()
    main.isKeyAvailable = false
    expect(await store.entryForShare(id)).toBeNull()
    main.isKeyAvailable = true
    vi.setSystemTime(START + HOUR_MS)
    expect(await store.entryForShare(id)).toBeNull()
  })

  it('is a draft with the times its length gives, as plain values', () => {
    const { store } = world.app
    expect(store.draftEntry(draft)).toEqual({
      name: 'draft',
      createdAt: START,
      expiresAt: START + HOUR_MS,
      snapshot: PAYLOAD,
      tags: ['release']
    })
    expect(store.draftEntry({ ...draft, ttlHours: null })).toMatchObject({
      expiresAt: START + WEEK_MS
    })
    expect(store.draftEntry({ ...draft, ttlHours: 9999 })).toMatchObject({
      expiresAt: START + WEEK_MS
    })
    expect(store.draftEntry({ name: 'bare', ttlHours: 1, snapshot: PAYLOAD })['tags']).toEqual([])
  })
})

describe('sharing a saved diff', () => {
  it('hands Sharing the diff and who it is for, and records it once the file is written', async () => {
    const { store, main } = world.app
    const id = (await store.save('one', 8, PAYLOAD)) ?? ''
    vi.setSystemTime(START + 9)
    expect(await store.share(id, [ANA, BEN])).toEqual({ ok: true, path: '/sealed.diffbro' })
    expect(main.exported).toHaveLength(1)
    expect(main.exported[0]).toMatchObject({
      sealable: { name: 'one', snapshot: PAYLOAD },
      fps: [ANA, BEN]
    })
    const sharedTo = [
      { fp: ANA, at: START + 9 },
      { fp: BEN, at: START + 9 }
    ]
    expect(store.entries()[0]?.sharedTo).toEqual(sharedTo)
    expect(store.persistedEntries()[0]?.['sharedTo']).toEqual(sharedTo)
  })

  it.each([
    ['the save dialog was closed', { canceled: true }],
    ['sealing failed', { error: 'no-identity' }]
  ])('records nothing when %s, and says what Sharing said', async (_what, answer) => {
    const { store, main } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    main.exportAnswer = answer
    expect(await store.share(id, [ANA])).toEqual(answer)
    expect(store.entries()[0]?.sharedTo).toEqual([])
  })

  it('asks Sharing for nothing when the diff cannot be read', async () => {
    const { store, main } = world.app
    expect(await store.share('gone', [ANA])).toEqual({ error: 'missing' })
    expect(main.exported).toEqual([])
  })
})

describe('sharing a diff that is not saved yet', () => {
  it('seals first, and only then saves the local twin and records who has it', async () => {
    const { store, main } = world.app
    const answer = await store.shareDraft(draft, [ANA])
    expect(answer).toEqual({ ok: true, path: '/sealed.diffbro', localCopy: true })
    expect(main.exported[0]?.sealable).toMatchObject({ name: 'draft', expiresAt: START + HOUR_MS })
    expect(store.entries()).toEqual([
      expect.objectContaining({
        name: 'draft',
        expiresAt: START + HOUR_MS,
        tags: ['release', 'imported'],
        sharedTo: [{ fp: ANA, at: START }]
      })
    ])
    expect(await store.load(store.entries()[0]?.id ?? '')).toEqual(PAYLOAD)
  })

  it('leaves nothing behind when the file was not written', async () => {
    const { store, main } = world.app
    main.exportAnswer = { canceled: true }
    expect(await store.shareDraft(draft, [ANA])).toEqual({ canceled: true })
    expect(store.entries()).toEqual([])
    expect(main.stored.has('vault')).toBe(false)
  })

  it('seals a kept draft for a week, and keeps its twin until it is deleted', async () => {
    const { store, main } = world.app
    await store.shareDraft({ ...draft, ttlHours: null }, [ANA])
    expect(main.exported[0]?.sealable).toMatchObject({ expiresAt: START + WEEK_MS })
    expect(store.entries()[0]?.expiresAt).toBeNull()
  })

  it('says the file went without a local copy when the twin could not be saved', async () => {
    const { store, main } = world.app
    main.isKeyAvailable = false
    expect(await store.shareDraft(draft, [ANA])).toMatchObject({ ok: true, localCopy: false })
    expect(store.entries()).toEqual([])
  })

  it('saves a twin on its own, and says whether it could', async () => {
    const { store, main } = world.app
    expect(await store.isShareTwinSaved(draft, [ANA, BEN])).toBe(true)
    expect(store.entries()[0]?.sharedTo.map((record) => record.fp)).toEqual([ANA, BEN])
    main.isKeyAvailable = false
    expect(await store.isShareTwinSaved(draft, [ANA])).toBe(false)
    expect(store.entries()).toHaveLength(1)
  })
})

describe('receiving a diff', () => {
  it('files it under its sender with the sender’s own times, tagged as received', async () => {
    const { store, main, desk } = world.app
    main.importAnswer = { ok: true, from: 'Ana', entry: { ...sent, tags: ['Release'] } }
    const answer = await store.importShared()
    const [received] = store.entries()
    expect(answer).toEqual({ ...main.importAnswer, id: received?.id })
    expect(received).toMatchObject({
      name: 'sent',
      from: 'Ana',
      createdAt: START - 1000,
      expiresAt: START + 1000,
      tags: ['imported', 'release']
    })
    expect(await store.load(received?.id ?? '')).toEqual(PAYLOAD)
    expect(desk.marked).toEqual([[received?.id, 'diffs']])
  })

  it('takes tags that are not a list as none: the sender is not trusted with them', async () => {
    const { store, main } = world.app
    main.importAnswer = { ok: true, from: 'Ana', entry: { ...sent, tags: 'release' } }
    await store.importShared()
    expect(store.entries()[0]?.tags).toEqual(['imported'])
  })

  it.each([{ error: 'bad-signature' }, { canceled: true }, { ok: false }])(
    'adds nothing, and says what Sharing said, for %j',
    async (answer) => {
      const { store, main } = world.app
      main.importAnswer = answer
      expect(await store.importShared()).toEqual(answer)
      expect(await store.importSharedFromPath('/dropped.diffbro')).toEqual(answer)
      expect(store.entries()).toEqual([])
    }
  )

  it('files a dropped file the same way, by the path it was dropped from', async () => {
    const { store, main } = world.app
    main.importAnswer = { ok: true, from: 'Ben', entry: sent }
    const answer = await store.importSharedFromPath('/dropped.diffbro')
    expect(main.importedPaths).toEqual(['/dropped.diffbro'])
    expect(answer['id']).toBe(store.entries()[0]?.id)
    expect(store.entries()[0]).toMatchObject({ from: 'Ben', tags: ['imported'] })
  })

  it('keeps a received diff’s times as they are, and puts the local tag first', async () => {
    const { store } = world.app
    const received = {
      name: 'afar',
      payload: PAYLOAD,
      createdAt: 5,
      expiresAt: START + 9,
      from: 'Ana'
    }
    await store.addShared({ ...received, tags: ['one'] })
    await store.addShared(received)
    expect(
      store.entries().map(({ createdAt, expiresAt, tags }) => [createdAt, expiresAt, tags])
    ).toEqual([
      [5, START + 9, ['imported', 'one']],
      [5, START + 9, ['imported']]
    ])
  })
})

describe('who a diff was sealed for', () => {
  it('is updated, not stacked, when it is sealed for the same key again', async () => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.recordShare(id, [ANA, BEN])
    vi.setSystemTime(START + 50)
    store.recordShare(id, [ANA])
    expect(store.entries()[0]?.sharedTo).toEqual([
      { fp: ANA, at: START + 50 },
      { fp: BEN, at: START }
    ])
  })

  it('takes no notice of an empty fingerprint, no list, or a diff that is gone', async () => {
    const { store, main } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    const file = main.stored.get('vault')
    store.recordShare(id, ['', ANA, ''])
    store.recordShare(id, null)
    store.recordShare(id, undefined)
    store.recordShare('gone', [BEN])
    expect(store.entries()[0]?.sharedTo).toEqual([{ fp: ANA, at: START }])
    expect(main.stored.get('vault')).not.toBe(file)
  })

  it('answers what a key has been sent, the most recent first', async () => {
    const { store } = world.app
    const first = (await store.save('first', 1, PAYLOAD)) ?? ''
    const second = (await store.save('second', 1, PAYLOAD)) ?? ''
    store.recordShare(first, [ANA])
    vi.setSystemTime(START + 50)
    store.recordShare(second, [ANA, BEN])
    expect(store.sharedWith(ANA)).toEqual([
      { id: second, name: 'second', at: START + 50 },
      { id: first, name: 'first', at: START }
    ])
    expect(store.sharedWith(BEN)).toEqual([{ id: second, name: 'second', at: START + 50 }])
    expect(store.sharedWith('c'.repeat(32))).toEqual([])
  })

  it('is still known after a reload', async () => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.recordShare(id, [ANA])
    store.reload()
    expect(store.sharedWith(ANA)).toEqual([{ id, name: 'one', at: START }])
  })
})
