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
      { name: 'a.txt', content: 'content of a.txt', path: '/tmp/a.txt' },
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
