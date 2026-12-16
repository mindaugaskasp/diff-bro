import { describe, expect, it } from 'vitest'
import { openLibraryWorld } from '../libraryWorld'

describe('asking to export one tag', () => {
  it('opens the export passphrase dialog on that tag', () => {
    const { store } = openLibraryWorld()
    store.askExport({ tag: 'ops' })
    expect(store.pendingExport).toEqual({ tag: 'ops' })
  })
})

describe('keeping a library that could not be read', () => {
  it('writes nothing over it, and says so', () => {
    const world = openLibraryWorld({ isUnreadable: true })
    world.store.persist()
    expect(world.persistCount()).toBe(0)
    expect(world.notices).toEqual(['Can’t read the snippet library, so this change isn’t saved.'])
  })

  it('writes a library that reads', () => {
    const world = openLibraryWorld()
    world.store.persist()
    expect([world.persistCount(), world.notices]).toEqual([1, []])
  })
})
