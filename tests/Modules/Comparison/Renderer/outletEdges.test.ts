import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../Characterisation/Comparison/storeSubject'

const WORKBOOK = { path: '/tmp/book.xlsx', name: 'book.xlsx', kind: 'spreadsheet', sheets: [] }

describe('a side that holds no text', () => {
  it('is written to the page as an empty side', async () => {
    const { store, world } = openComparison()
    store.receive('left', WORKBOOK)
    store.receive('right', fileAt('b.txt', 'only line'))
    await store.exportDiff()
    expect(world.exports.map((one) => one.name)).toEqual(['book.xlsx-vs-b.txt'])
    expect(world.exports[0]?.text).toContain('only line')
  })
})

describe('a replacement of no files', () => {
  it('empties the comparison and places nothing', async () => {
    const { typed: store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    await store.loadReplacement([])
    expect([store.left, store.right]).toEqual([null, null])
  })
})

describe('a patch of a side that holds no text', () => {
  it('is cut against an empty side', async () => {
    const { store, world } = openComparison()
    store.receive('left', { path: '/tmp/a.txt', name: 'a.txt' })
    store.receive('right', fileAt('b.txt', 'only line'))
    await store.copyDiff()
    expect(world.copied.join('')).toContain('+only line')
  })
})
