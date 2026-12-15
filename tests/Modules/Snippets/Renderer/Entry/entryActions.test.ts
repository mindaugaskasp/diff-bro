import { describe, expect, it } from 'vitest'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

describe('a snippet a file kept without its box or what binds it', () => {
  it('is opened as an empty box bound to its id alone', async () => {
    const world = openLibraryWorld({ entries: [keptSnippet({ id: 'bare', name: 'Bare' })] })
    await world.store.load('bare')
    expect(world.openedBoxes).toEqual([{ iv: '', ['data']: '' }])
    expect(world.bindings).toEqual(['bare||0'])
  })

  it('opens as nothing, and is dropped', async () => {
    const world = openLibraryWorld({ entries: [keptSnippet({ id: 'bare', name: 'Bare' })] })
    expect(await world.store.load('bare')).toBeNull()
    expect(world.store.entries).toEqual([])
  })
})

describe('creating a snippet while the keychain refuses', () => {
  it('keeps nothing and says why', async () => {
    const { store } = openLibraryWorld({ isLocked: true })
    expect(await store.create({ name: 'Draft', content: 'text' })).toBeNull()
    expect(store.keyError).toBe('locked')
    expect(store.entries).toEqual([])
  })
})

describe('reordering a group', () => {
  it('names no row when the one asked for is not there', () => {
    const { store } = openLibraryWorld({ entries: [keptSnippet({ id: 'only', name: 'Only' })] })
    expect(store.reorder('listed', 3, 0)).toBeNull()
  })
})
