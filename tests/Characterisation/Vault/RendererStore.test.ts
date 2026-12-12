import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diffBinding, sealText } from './cryptSubject'
import { UNTITLED, type World, openWorld } from './rendererSubject'

const START = 1_765_400_000_000
const HOUR_MS = 3_600_000
const WEEK_MS = 168 * HOUR_MS
const PAYLOAD = { mode: 'paste', pasteLeft: 'secret left', pasteRight: 'secret right' }
const JSON_FILES = { mode: 'file', left: { name: 'a.json' }, right: { name: 'b.json' } }
const KEY_ERROR = 'vault-key-unavailable'

const names = (entries: readonly { name: string }[]): string[] => entries.map(({ name }) => name)
const world: { app: World } = { app: openWorld() }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(START)
  world.app = openWorld()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('a saved diff that must not open', () => {
  it.each([
    ['its expiry is put off', { expiresAt: START + 2 * HOUR_MS }],
    ['it is made to never expire', { expiresAt: null }],
    ['its making is moved', { createdAt: START - 1 }],
    ['a sender is put on it', { from: 'Ana' }]
  ])('is dropped, and its tab told, once %s', async (_what, change) => {
    const { store, desk } = world.app
    const id = (await store.save('victim', 1, PAYLOAD)) ?? ''
    const other = await store.save('bystander', 1, PAYLOAD)
    store.amend(id, change)
    expect(await store.load(id)).toBeNull()
    expect(store.entries().map((entry) => entry.id)).toEqual([other])
    expect(store.persistedEntries().map((entry) => entry['id'])).toEqual([other])
    expect(desk.forgotten).toEqual([id])
    expect(store.keyError()).toBeNull()
  })

  it('is dropped when what it holds is not a diff at all', async () => {
    const { main } = world.app
    const box = sealText(main.key, 'not json', diffBinding('d1', START, null))
    const kept = { id: 'd1', name: 'odd', createdAt: START, expiresAt: null, from: null }
    const file = { entries: [{ ...kept, iv: box.nonce, ['data']: box.ciphertext }] }
    const { store } = openWorld(JSON.stringify(file))
    expect(await store.load('d1')).toBeNull()
    expect(store.entries()).toEqual([])
  })

  it('is not opened once it has expired, and is left for the purge', async () => {
    const { store } = world.app
    const id = (await store.save('doomed', 1, PAYLOAD)) ?? ''
    vi.setSystemTime(START + HOUR_MS)
    expect(await store.load(id)).toBeNull()
    expect(store.entries()).toHaveLength(1)
    vi.setSystemTime(START + HOUR_MS - 1)
    expect(await store.load(id)).toEqual(PAYLOAD)
  })

  it('is not opened under an id there is no diff for', async () => {
    const { store } = world.app
    await store.save('one', 1, PAYLOAD)
    expect(await store.load('gone')).toBeNull()
    expect(store.entries()).toHaveLength(1)
  })
})

describe('a key that cannot be had', () => {
  it('purges nothing on a load: the diff is kept, and the failure is said', async () => {
    const { store, main, desk } = world.app
    const id = (await store.save('precious', 1, PAYLOAD)) ?? ''
    const file = main.stored.get('vault')
    main.isKeyAvailable = false
    expect(await store.load(id)).toBeNull()
    expect(store.keyError()).toBe(KEY_ERROR)
    expect(store.entries()).toHaveLength(1)
    expect(main.stored.get('vault')).toBe(file)
    expect(desk.forgotten).toEqual([])
  })

  it('is forgotten once a diff opens again', async () => {
    const { store, main } = world.app
    const id = (await store.save('precious', 1, PAYLOAD)) ?? ''
    main.isKeyAvailable = false
    await store.load(id)
    main.isKeyAvailable = true
    expect(await store.load(id)).toEqual(PAYLOAD)
    expect(store.keyError()).toBeNull()
  })

  it('saves nothing: no entry, no file, no tag asked for, no row marked', async () => {
    const { store, main, desk } = world.app
    main.isKeyAvailable = false
    expect(await store.save('lost', 1, PAYLOAD, ['work'])).toBeNull()
    expect(store.keyError()).toBe(KEY_ERROR)
    expect(store.entries()).toEqual([])
    expect(main.stored.has('vault')).toBe(false)
    expect(desk.registered).toEqual([])
    expect(desk.marked).toEqual([])
  })

  it('leaves a diff as it was when it cannot be sealed again', async () => {
    const { store, main } = world.app
    const id = (await store.save('first', 1, PAYLOAD, ['work'])) ?? ''
    const before = store.entries()
    main.isKeyAvailable = false
    expect(
      await store.update(id, { name: 'second', ttlHours: null, snapshot: JSON_FILES })
    ).toBeNull()
    expect(store.keyError()).toBe(KEY_ERROR)
    expect(store.entries()).toEqual(before)
  })
})

describe('saving a diff', () => {
  it('keeps it sealed, lists it, and gives back exactly what was saved', async () => {
    const { store } = world.app
    const id = (await store.save('my diff', 1, PAYLOAD)) ?? ''
    expect(store.entries()).toEqual([
      {
        id,
        name: 'my diff',
        createdAt: START,
        expiresAt: START + HOUR_MS,
        from: null,
        order: -1,
        format: null,
        isFavorite: false,
        tags: [],
        sharedTo: []
      }
    ])
    expect(store.activeEntries()).toEqual(store.entries())
    expect(await store.load(id)).toEqual(PAYLOAD)
  })

  it('writes the name and the times in the clear, and the content only sealed', async () => {
    const { store, main } = world.app
    const id = await store.save('my diff', 1, PAYLOAD)
    const [kept] = store.persistedEntries()
    expect(Object.keys(kept ?? {}).toSorted()).toEqual([
      'createdAt',
      'data',
      'expiresAt',
      'favorite',
      'format',
      'from',
      'id',
      'iv',
      'name',
      'order',
      'sharedTo',
      'tags'
    ])
    expect(kept).toMatchObject({ id, name: 'my diff', favorite: false, order: -1, sharedTo: [] })
    expect(main.stored.get('vault')).not.toContain('secret left')
    expect(main.stored.get('vault')).toMatch(/^\{"entries":\[.*\]\}$/)
  })

  it('gives each a different id', async () => {
    const { store } = world.app
    const first = await store.save('one', 1, PAYLOAD)
    const second = await store.save('two', 1, PAYLOAD)
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(second).not.toBe(first)
  })

  it('calls a diff saved with no name untitled', async () => {
    const { store } = world.app
    await store.save('', 1, PAYLOAD)
    expect(names(store.entries())).toEqual([UNTITLED])
  })

  it.each([
    ['an hour', 1, HOUR_MS],
    ['a week', 168, WEEK_MS],
    ['more than a week, cut to a week', 9999, WEEK_MS],
    ['no length, taken as an hour', 0, HOUR_MS],
    ['a minute, raised to six', 1 / 60, HOUR_MS / 10]
  ])('keeps it for %s', async (_what, hours, span) => {
    const { store } = world.app
    await store.save('timed', hours, PAYLOAD)
    expect(store.entries()[0]?.expiresAt).toBe(START + span)
  })

  it('keeps it until it is deleted when no length is given', async () => {
    const { store } = world.app
    const id = (await store.save('kept', null, PAYLOAD)) ?? ''
    expect(store.entries()[0]?.expiresAt).toBeNull()
    vi.setSystemTime(START + 10 * WEEK_MS)
    store.tick()
    expect(store.activeEntries()).toHaveLength(1)
    expect(await store.load(id)).toEqual(PAYLOAD)
  })

  it('records the compared files’ format, and none for pasted text', async () => {
    const { store } = world.app
    await store.save('files', 1, JSON_FILES)
    await store.save('pasted', 1, PAYLOAD)
    expect(store.entries().map((entry) => entry.format)).toEqual(['json', null])
  })

  it('keeps the tags the registry gives back, asked once and with no colours', async () => {
    const { store, desk } = world.app
    await store.save('tagged', 1, PAYLOAD, ['Work', 'work', ' WIP '])
    expect(store.entries()[0]?.tags).toEqual(['work', 'wip'])
    expect(desk.registered).toEqual([{ tags: ['Work', 'work', ' WIP '], colors: null }])
  })

  it('keeps a tag that matches the format, and leaves an untagged diff untagged', async () => {
    const { store } = world.app
    await store.save('picked', 1, JSON_FILES, ['json'])
    await store.save('bare', 1, JSON_FILES)
    expect(store.entries().map((entry) => entry.tags)).toEqual([['json'], []])
  })

  it('marks the row it just made, in the list of diffs', async () => {
    const { store, desk } = world.app
    const id = await store.save('new', 1, PAYLOAD)
    expect(desk.marked).toEqual([[id, 'diffs']])
  })
})

describe('saving over a diff', () => {
  it('seals the new content in place: same id, making, star and place', async () => {
    const { store } = world.app
    const id = (await store.save('first', 1, PAYLOAD, ['old'])) ?? ''
    store.toggleFavorite(id)
    vi.setSystemTime(START + 5000)
    const next = { name: 'second', ttlHours: 8, snapshot: JSON_FILES, tags: ['New'] }
    expect(await store.update(id, next)).toBe(id)
    expect(store.entries()).toEqual([
      expect.objectContaining({
        id,
        name: 'second',
        createdAt: START,
        expiresAt: START + 5000 + 8 * HOUR_MS,
        format: 'json',
        isFavorite: true,
        order: -1,
        tags: ['new']
      })
    ])
    expect(await store.load(id)).toEqual(JSON_FILES)
    expect(store.persistedEntries()[0]).toMatchObject({ name: 'second', favorite: true })
  })

  it('keeps the name when none is given, and can turn a timed diff into a kept one', async () => {
    const { store } = world.app
    const id = (await store.save('first', 1, PAYLOAD)) ?? ''
    await store.update(id, { name: '', ttlHours: null, snapshot: PAYLOAD })
    expect(store.entries()[0]).toMatchObject({ name: 'first', expiresAt: null, tags: [] })
    expect(await store.load(id)).toEqual(PAYLOAD)
  })

  it('marks no row: nothing new was made', async () => {
    const { store, desk } = world.app
    const id = (await store.save('first', 1, PAYLOAD)) ?? ''
    await store.update(id, { name: 'second', ttlHours: 1, snapshot: PAYLOAD })
    expect(desk.marked).toEqual([[id, 'diffs']])
  })

  it('does nothing for a diff that is gone, or one someone else sent', async () => {
    const { store } = world.app
    const received = {
      name: 'theirs',
      payload: PAYLOAD,
      createdAt: START,
      expiresAt: START + HOUR_MS
    }
    const id = (await store.addShared({ ...received, from: 'Ana' })) ?? ''
    const before = store.entries()
    const next = { name: 'mine now', ttlHours: null, snapshot: JSON_FILES }
    expect(await store.update(id, next)).toBeNull()
    expect(await store.update('gone', next)).toBeNull()
    expect(store.entries()).toEqual(before)
  })
})

describe('what the lists show', () => {
  it('leaves out what has expired, by the time the store last looked', async () => {
    const { store } = world.app
    await store.save('short', 1, PAYLOAD)
    await store.save('long', 8, PAYLOAD)
    vi.setSystemTime(START + HOUR_MS)
    expect(names(store.activeEntries())).toEqual(['short', 'long'])
    store.tick()
    expect(store.now()).toBe(START + HOUR_MS)
    expect(names(store.activeEntries())).toEqual(['long'])
  })

  it('purges what has expired from the file too, and writes nothing when nothing has', async () => {
    const { store, main } = world.app
    await store.save('short', 1, PAYLOAD)
    await store.save('kept', null, PAYLOAD)
    main.stored.delete('vault')
    store.tick()
    expect(main.stored.has('vault')).toBe(false)
    vi.setSystemTime(START + HOUR_MS)
    store.tick()
    expect(names(store.entries())).toEqual(['kept'])
    expect(store.persistedEntries().map((entry) => entry['name'])).toEqual(['kept'])
  })

  it('puts favourites first, and otherwise keeps the order they were saved in', async () => {
    const { store } = world.app
    await store.save('one', 1, PAYLOAD)
    const two = (await store.save('two', 1, PAYLOAD)) ?? ''
    await store.save('three', 1, PAYLOAD)
    store.toggleFavorite(two)
    expect(names(store.activeEntries())).toEqual(['two', 'one', 'three'])
  })

  it('sorts each diff into one of four groups: mine or received, starred or not', async () => {
    const { store } = world.app
    const received = { payload: PAYLOAD, createdAt: START, expiresAt: START + HOUR_MS }
    await store.save('plain', 1, PAYLOAD)
    const starred = (await store.save('starred', 1, PAYLOAD)) ?? ''
    await store.addShared({ ...received, name: 'from ana', from: 'Ana' })
    const ben = (await store.addShared({ ...received, name: 'from ben', from: 'Ben' })) ?? ''
    store.toggleFavorite(starred)
    store.toggleFavorite(ben)
    expect(names(store.group('favoritesOwn'))).toEqual(['starred'])
    expect(names(store.group('ownActive'))).toEqual(['plain'])
    expect(names(store.group('importedFavorites'))).toEqual(['from ben'])
    expect(names(store.group('importedOthers'))).toEqual(['from ana'])
    expect(names(store.receivedEntries())).toEqual(['from ben', 'from ana'])
  })

  it('reads again what another window wrote', async () => {
    const { store, secondWindow } = world.app
    await store.save('here', 1, PAYLOAD)
    const other = secondWindow()
    await other.save('there', 1, PAYLOAD)
    expect(names(store.entries())).toEqual(['here'])
    vi.setSystemTime(START + 7)
    store.reload()
    expect(names(store.entries())).toEqual(['here', 'there'])
    expect(store.now()).toBe(START + 7)
  })

  it('stars and unstars a diff, and keeps that in the file', async () => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.toggleFavorite(id)
    expect(store.persistedEntries()[0]).toMatchObject({ favorite: true })
    store.toggleFavorite(id)
    store.toggleFavorite('gone')
    expect(store.persistedEntries()[0]).toMatchObject({ favorite: false })
  })
})

async function threeSaved(): Promise<string[]> {
  const { store } = world.app
  const ids = [
    await store.save('one', null, PAYLOAD),
    await store.save('two', null, PAYLOAD),
    await store.save('three', null, PAYLOAD)
  ]
  return ids.map((id) => id ?? '')
}

describe('the order the reader set', () => {
  it('moves a row down to where it was dropped, and says which moved', async () => {
    const { store } = world.app
    const [one] = await threeSaved()
    expect(store.reorder('ownActive', 0, 2)).toBe(one)
    expect(names(store.group('ownActive'))).toEqual(['two', 'one', 'three'])
    expect(store.group('ownActive').map((entry) => entry.order)).toEqual([0, 1, 2])
  })

  it('moves a row up, and to either end', async () => {
    const { store } = world.app
    await threeSaved()
    store.reorder('ownActive', 2, 0)
    expect(names(store.group('ownActive'))).toEqual(['three', 'one', 'two'])
    store.reorder('ownActive', 0, 3)
    expect(names(store.group('ownActive'))).toEqual(['one', 'two', 'three'])
    store.reorder('ownActive', 1, 99)
    expect(names(store.group('ownActive'))).toEqual(['one', 'three', 'two'])
  })

  it('keeps the order in the file, so it survives a reload', async () => {
    const { store } = world.app
    await threeSaved()
    store.reorder('ownActive', 0, 2)
    store.reload()
    expect(names(store.group('ownActive'))).toEqual(['two', 'one', 'three'])
    expect(store.persistedEntries().map((entry) => [entry['name'], entry['order']])).toEqual([
      ['one', 1],
      ['two', 0],
      ['three', 2]
    ])
  })

  it('leads the group with a diff saved after the others were arranged', async () => {
    const { store } = world.app
    await threeSaved()
    store.reorder('ownActive', 0, 2)
    await store.save('newest', null, PAYLOAD)
    expect(names(store.group('ownActive'))).toEqual(['newest', 'two', 'one', 'three'])
  })

  it('arranges one group and leaves the other three as they were', async () => {
    const { store } = world.app
    const [one, two] = await threeSaved()
    store.toggleFavorite(one ?? '')
    store.toggleFavorite(two ?? '')
    store.reorder('favoritesOwn', 0, 2)
    expect(names(store.group('favoritesOwn'))).toEqual(['two', 'one'])
    expect(names(store.group('ownActive'))).toEqual(['three'])
    expect(store.entries().find((entry) => entry.name === 'three')?.order).toBe(-1)
  })

  it('leaves the star, the tags and the expiry alone', async () => {
    const { store } = world.app
    const before = (await threeSaved()).length
    const untouched = store.entries().map(({ order: _order, ...others }) => others)
    store.reorder('ownActive', 0, 2)
    expect(store.entries().map(({ order: _order, ...others }) => others)).toEqual(untouched)
    expect(store.entries()).toHaveLength(before)
  })

  it.each(['active', 'entries', 'importedActive', 'constructor', '', 'sharedWith'])(
    'moves nothing in %j, which is not a group',
    async (group) => {
      const { store } = world.app
      await threeSaved()
      const before = store.entries()
      expect(store.reorder(group, 0, 2)).toBeNull()
      expect(store.entries()).toEqual(before)
    }
  )

  it('moves nothing from a place there is no row at, but numbers the group', async () => {
    const { store } = world.app
    await threeSaved()
    expect(store.reorder('ownActive', 7, 0)).toBeNull()
    expect(names(store.group('ownActive'))).toEqual(['one', 'two', 'three'])
  })

  it('shows diffs from before there was an order in the order they were in', () => {
    const kept = { createdAt: START, expiresAt: null, from: null, iv: 'x', ['data']: 'y' }
    const file = {
      entries: [
        { ...kept, id: 'a', name: 'first' },
        { ...kept, id: 'b', name: 'second', order: 'top' },
        { ...kept, id: 'c', name: 'third' }
      ]
    }
    const { store } = openWorld(JSON.stringify(file))
    expect(store.group('ownActive').map(({ name, order }) => [name, order])).toEqual([
      ['first', 0],
      ['second', 1],
      ['third', 2]
    ])
  })
})

describe('tags, names and the two confirmations', () => {
  it('retags a diff in place, with the colours picked for new tags', async () => {
    const { store, desk } = world.app
    const id = (await store.save('one', 1, PAYLOAD, ['old'])) ?? ''
    store.setTags(id, ['Fresh', 'next'], { fresh: '#abc' })
    expect(store.entries()[0]?.tags).toEqual(['fresh', 'next'])
    expect(store.persistedEntries()[0]?.['tags']).toEqual(['fresh', 'next'])
    expect(desk.registered.at(-1)).toEqual({ tags: ['Fresh', 'next'], colors: { fresh: '#abc' } })
    expect(await store.load(id)).toEqual(PAYLOAD)
  })

  it('asks the registry nothing for a diff that is gone', () => {
    const { store, desk } = world.app
    store.setTags('gone', ['work'])
    expect(desk.registered).toEqual([])
  })

  it('renames a diff in place, trimmed and cut to a hundred and twenty characters', async () => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.rename(id, '  renamed  ')
    expect(store.persistedEntries()[0]?.['name']).toBe('renamed')
    store.rename(id, 'x'.repeat(200))
    expect(store.entries()[0]?.name).toBe('x'.repeat(120))
    expect(await store.load(id)).toEqual(PAYLOAD)
  })

  it.each(['', '   ', null, undefined])('keeps the name when it is renamed to %j', async (name) => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.rename(id, name)
    store.rename('gone', 'other')
    expect(names(store.entries())).toEqual(['one'])
  })

  it('opens the retag dialog on a diff and its tags as they are now', async () => {
    const { store } = world.app
    const id = (await store.save('one', 1, PAYLOAD, ['work'])) ?? ''
    store.requestRetag(id)
    expect(store.pendingRetag()).toEqual({ id, name: 'one', tags: ['work'] })
    store.setTags(id, ['other'])
    expect(store.pendingRetag()).toEqual({ id, name: 'one', tags: ['work'] })
    store.cancelRetag()
    expect(store.pendingRetag()).toBeNull()
  })

  it('opens no retag dialog for a diff that is gone', () => {
    const { store } = world.app
    store.requestRetag('gone')
    expect(store.pendingRetag()).toBeNull()
  })

  it('deletes only once the deletion is confirmed, and tells the tabs', async () => {
    const { store, desk } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.requestDelete(id, 'one')
    expect(store.pendingDelete()).toEqual({ id, name: 'one' })
    expect(store.entries()).toHaveLength(1)
    store.confirmDelete()
    expect(store.pendingDelete()).toBeNull()
    expect(store.entries()).toEqual([])
    expect(store.persistedEntries()).toEqual([])
    expect(desk.forgotten).toEqual([id])
  })

  it('deletes nothing when the deletion is backed out of, or none was asked for', async () => {
    const { store, desk } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    store.requestDelete(id, 'one')
    store.cancelDelete()
    store.confirmDelete()
    expect(store.pendingDelete()).toBeNull()
    expect(store.entries()).toHaveLength(1)
    expect(desk.forgotten).toEqual([])
  })

  it('removes a diff at once when asked to outright', async () => {
    const { store, desk } = world.app
    const id = (await store.save('one', 1, PAYLOAD)) ?? ''
    const other = await store.save('two', 1, PAYLOAD)
    store.remove(id)
    expect(store.persistedEntries().map((entry) => entry['id'])).toEqual([other])
    expect(desk.forgotten).toEqual([id])
  })
})

describe('a backup of the kept diffs', () => {
  it('carries every kept diff with its content, name and tags, and no timed one', async () => {
    const { store } = world.app
    await store.save('kept', null, PAYLOAD, ['work'])
    await store.save('timed', 1, PAYLOAD)
    await store.save('files', null, JSON_FILES)
    expect(await store.fullBundle()).toEqual({
      diffs: [
        { name: 'kept', payload: PAYLOAD, tags: ['work'] },
        { name: 'files', payload: JSON_FILES, tags: [] }
      ]
    })
  })

  it('is empty with nothing saved, and when the key cannot be had', async () => {
    const { store, main } = world.app
    expect(await store.fullBundle()).toEqual({ diffs: [] })
    await store.save('kept', null, PAYLOAD)
    main.isKeyAvailable = false
    expect(await store.fullBundle()).toEqual({ diffs: [] })
    expect(store.keyError()).toBe(KEY_ERROR)
    expect(store.entries()).toHaveLength(1)
  })

  it('is restored as kept diffs of this machine’s own, sealed under its key', async () => {
    const { store, desk } = world.app
    const bundle = { diffs: [{ name: 'back', payload: PAYLOAD, tags: ['Work', 7, 'wip'] }] }
    await store.restoreBundle(bundle)
    const [restored] = store.entries()
    expect(restored).toMatchObject({
      name: 'back',
      createdAt: START,
      expiresAt: null,
      from: null,
      tags: ['work', 'wip']
    })
    expect(await store.load(restored?.id ?? '')).toEqual(PAYLOAD)
    expect(desk.marked).toEqual([])
  })

  it.each([
    ['nothing', null],
    ['text', 'bundle'],
    ['a bundle with no diffs', {}],
    ['diffs that are not diffs', { diffs: [null, 'x', 7, {}, { payload: 'x' }, { payload: null }] }]
  ])('restores nothing from %s', async (_what, bundle) => {
    const { store } = world.app
    await store.restoreBundle(bundle)
    expect(store.entries()).toEqual([])
  })

  it('restores a diff whose name is not text as untitled, and one with no tags untagged', async () => {
    const { store } = world.app
    await store.restoreBundle({ diffs: [{ name: 7, payload: PAYLOAD, tags: 'work' }] })
    expect(store.entries()[0]).toMatchObject({ name: UNTITLED, tags: [] })
  })

  it('goes round: what a bundle carried is what its restore gives back', async () => {
    const { store } = world.app
    await store.save('kept', null, JSON_FILES, ['work'])
    const bundle = await store.fullBundle()
    const other = openWorld().store
    await other.restoreBundle(bundle)
    expect(await other.fullBundle()).toEqual(bundle)
  })
})
