import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'

describe('the side a file is being read for', () => {
  it('is the side picked, once main says it is reading, and none when the file is in', async () => {
    const { typed: store, world } = openComparison({ picks: [fileAt('a.txt')] })
    const picking = store.pick('right')
    expect([store.openingSide, store.readingSide]).toEqual(['right', null])
    store.markReading()
    expect(store.readingSide).toBe('right')
    await picking
    expect([store.openingSide, store.readingSide, store.right?.name]).toEqual([null, null, 'a.txt'])
    expect(world.picks).toEqual([])
  })

  it('is the side a dropped or placed path is read for', async () => {
    const { typed: store } = openComparison({ disk: { '/b.txt': fileAt('b.txt') } })
    const dropping = store.drop('left', '/b.txt')
    store.markReading()
    expect(store.readingSide).toBe('left')
    await dropping
    const placing = store.place('right', '/b.txt')
    store.markReading()
    expect(store.readingSide).toBe('right')
    await placing
    expect(store.readingSide).toBeNull()
  })

  it('is none when main reads a file no side asked for, or a read fails', async () => {
    const { typed: store } = openComparison()
    store.markReading()
    expect(store.readingSide).toBeNull()
    const failing = store.drop('left', '/missing.txt')
    store.markReading()
    await expect(failing).rejects.toThrow('cannot read /missing.txt')
    expect([store.openingSide, store.readingSide]).toEqual([null, null])
  })
})
