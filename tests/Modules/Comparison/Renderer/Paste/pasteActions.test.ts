import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'

type Typed = ReturnType<typeof openComparison>['typed']

const inputsOf = (store: Typed): unknown[] => [
  store.mode,
  store.pasteLeft,
  store.pasteRight,
  store.pasteLeftName,
  store.pasteRightName,
  store.pasteLeftFile,
  store.pasteRightFile
]

describe('comparing a loaded side with text', () => {
  it('opens the inputs with the left side kept and the right one empty', () => {
    const { typed: store } = openComparison()
    Object.assign(store, { pasteLeft: 'old', pasteRight: 'old', pasteRightName: 'old' })
    store.receive('left', fileAt('a.txt'))
    store.compareWithText()
    expect(inputsOf(store)).toEqual([
      'paste',
      '',
      '',
      '',
      '',
      { ...fileAt('a.txt'), isCarried: true },
      null
    ])
  })

  it('keeps the right side where it is loaded', () => {
    const { typed: store } = openComparison()
    store.receive('right', fileAt('b.txt'))
    store.pasteLeftFile = fileAt('stale.txt')
    store.compareWithText()
    expect([store.mode, store.pasteLeftFile, store.pasteRightFile?.name]).toEqual([
      'paste',
      null,
      'b.txt'
    ])
  })

  it('does nothing unless exactly one side is loaded', () => {
    const { typed: store } = openComparison()
    store.compareWithText()
    expect(store.mode).toBe('files')
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    store.compareWithText()
    expect([store.mode, store.pasteLeftFile]).toEqual(['files', null])
  })

  it('compares a snippet as the side it was, linked to the library', () => {
    const { typed: store } = openComparison()
    const snippet = { path: null, name: 'Live', content: 'x', snippetId: 's1' }
    store.receive('left', snippet)
    store.compareWithText()
    store.pasteRight = 'y'
    store.comparePasted()
    expect(store.left).toEqual(snippet)
  })

  it('compares a file as the side it was, where it is on disk', () => {
    const { typed: store } = openComparison()
    store.receive('right', fileAt('b.txt'))
    store.compareWithText()
    store.pasteLeft = 'y'
    store.comparePasted()
    expect(store.right).toEqual(fileAt('b.txt'))
  })

  it('follows the file on disk while the text is typed', async () => {
    const { typed: store, world } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.compareWithText()
    world.disk['/tmp/a.txt'] = fileAt('a.txt', 'moved on')
    await store.refreshFromDisk()
    store.pasteRight = 'y'
    store.comparePasted()
    expect(store.left).toEqual(fileAt('a.txt', 'moved on'))
  })

  it('compares a file put in its place afterwards as a pasted copy', () => {
    const { typed: store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.compareWithText()
    store.clearPasteFile('left')
    store.receivePasteFile('left', fileAt('c.txt'))
    store.pasteRight = 'y'
    store.comparePasted()
    expect(store.left).toEqual({ path: null, name: 'c.txt', content: 'content of c.txt' })
  })

  it('refuses a side that cannot be pasted against, saying why', () => {
    const { typed: store } = openComparison()
    store.receive('left', { path: '/tmp/b.xlsx', name: 'b.xlsx', kind: 'spreadsheet', sheets: [] })
    store.pasteRight = 'kept'
    store.compareWithText()
    expect([store.mode, store.pasteLeftFile, store.pasteRight, store.notice]).toEqual([
      'files',
      null,
      'kept',
      '"b.xlsx" is a spreadsheet — open it as a file comparison, not in paste mode.'
    ])
  })
})
