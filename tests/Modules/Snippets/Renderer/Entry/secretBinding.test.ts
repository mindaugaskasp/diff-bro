import { describe, expect, it } from 'vitest'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

const BOUND = { id: 'kept', aadSalt: 'salt', createdAt: 7 }

type World = ReturnType<typeof openLibraryWorld>

// The kept entry's binding, and the texts its box and first version open to.
function textsOf(world: World): Readonly<Record<string, unknown>> {
  const entry = world.store.entries.at(0)
  const version = entry?.history.at(0)
  return {
    binding: entry?.binding,
    current: world.texts.get(String(entry?.data)),
    earlier: world.texts.get(String(version?.data))
  }
}

describe('a snippet’s secret flag, bound into its box', () => {
  it('is sealed into a new snippet’s binding', async () => {
    const world = openLibraryWorld()
    const id = await world.store.create({ name: 'Token', content: 'abc', isSecret: true })
    expect(world.bindings).toHaveLength(1)
    expect(world.bindings[0]).toMatch(/\|secret$/)
    expect(world.store.entries.find((entry) => entry.id === id)?.binding).toBe(2)
  })

  it('moves an older snippet to the binding that holds its flag once it opens', async () => {
    const world = openLibraryWorld({
      entries: [
        keptSnippet({
          ...BOUND,
          name: 'Old',
          iv: 'iv',
          ['data']: 'nowBox',
          history: [{ savedAt: 1, iv: 'iv0', ['data']: 'oldBox' }]
        })
      ],
      texts: { nowBox: 'current', oldBox: 'earlier' }
    })
    expect(await world.store.load('kept')).toBe('current')
    expect(textsOf(world)).toEqual({ binding: 2, current: 'current', earlier: 'earlier' })
    expect(world.bindings.filter((bound) => bound === 'kept|salt|7|open')).toHaveLength(2)
    expect(world.persistCount()).toBeGreaterThan(0)
  })

  it('seals the content and every version again when the flag changes', async () => {
    const world = openLibraryWorld({
      entries: [
        keptSnippet({
          ...BOUND,
          name: 'Bound',
          binding: 2,
          iv: 'iv',
          ['data']: 'nowBox',
          history: [{ savedAt: 1, iv: 'iv0', ['data']: 'oldBox' }]
        })
      ],
      texts: { nowBox: 'current', oldBox: 'earlier' }
    })
    await world.store.setSnippetSecret('kept', true)
    expect(world.store.entries[0]?.secret).toBe(true)
    expect(textsOf(world)).toEqual({ binding: 2, current: 'current', earlier: 'earlier' })
    expect(world.bindings.filter((bound) => bound === 'kept|salt|7|secret')).toHaveLength(2)
  })

  it.each([
    ['seal again', 'oldBox', true],
    ['open a version', 'refusedBox', false]
  ])('leaves the flag as it was when the keychain refuses to %s', async (...[, box, isLocked]) => {
    const history = [{ savedAt: 1, iv: 'iv0', ['data']: box }]
    const world = openLibraryWorld({
      entries: [
        keptSnippet({ ...BOUND, name: 'Bound', binding: 2, iv: 'iv', ['data']: 'nowBox', history })
      ],
      texts: { nowBox: 'current', oldBox: 'earlier' },
      isLocked
    })
    await world.store.setSnippetSecret('kept', true)
    expect(world.store.entries[0]?.secret).toBe(false)
    expect(world.store.keyError).toBe('locked')
    expect(world.persistCount()).toBe(0)
  })

  it('leaves the flag as it was when the keychain refuses to seal the box again', async () => {
    const world = openLibraryWorld({
      entries: [keptSnippet({ ...BOUND, name: 'Bound', binding: 2, iv: 'iv', ['data']: 'nowBox' })],
      texts: { nowBox: 'current' },
      isLocked: true
    })
    await world.store.setSnippetSecret('kept', true)
    expect(world.store.entries[0]?.secret).toBe(false)
    expect(world.store.keyError).toBe('locked')
    expect(world.persistCount()).toBe(0)
  })

  it('leaves the flag as it was when the keychain refuses to open the box', async () => {
    const world = openLibraryWorld({
      entries: [keptSnippet({ ...BOUND, name: 'Bound', binding: 2, iv: 'iv', ['data']: 'nowBox' })],
      isOpenRefused: true
    })
    await world.store.setSnippetSecret('kept', true)
    expect(world.store.entries[0]?.secret).toBe(false)
    expect(world.store.keyError).toBe('locked')
  })

  it('leaves behind a version that no longer opens, and changes nothing when the box itself does not', async () => {
    const world = openLibraryWorld({
      entries: [
        keptSnippet({
          ...BOUND,
          name: 'Bound',
          binding: 2,
          iv: 'iv',
          ['data']: 'nowBox',
          history: [{ savedAt: 1, iv: 'iv0', ['data']: 'lostBox' }]
        }),
        keptSnippet({ id: 'gone', name: 'Gone', binding: 2, iv: 'iv', ['data']: 'missingBox' })
      ],
      texts: { nowBox: 'current' }
    })
    await world.store.setSnippetSecret('kept', true)
    expect(world.store.entries[0]?.history).toEqual([])
    await world.store.setSnippetSecret('gone', true)
    expect(world.store.entries[1]?.secret).toBe(false)
  })
})
