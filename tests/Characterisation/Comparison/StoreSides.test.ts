import { describe, expect, it } from 'vitest'
import { type Side, fileAt, openComparison } from './storeSubject'

const BOOK: Side = {
  path: '/tmp/b.xlsx',
  name: 'b.xlsx',
  kind: 'spreadsheet',
  sheets: [{ name: 'S', rows: [['a', 1]] }]
}
const BIG: Side = {
  path: '/big/app.log',
  name: 'app.log',
  kind: 'streamed',
  size: 60 * 1024 * 1024
}

describe('what is loaded', () => {
  it('is ready with both sides, and active with either', () => {
    const { store } = openComparison()
    expect([store.isReady(), store.hasActive(), store.canSave()]).toEqual([false, false, false])
    store.receive('left', fileAt('a.txt'))
    expect([store.isReady(), store.hasActive(), store.canSave()]).toEqual([false, true, false])
    store.receive('right', fileAt('b.txt'))
    expect([store.isReady(), store.hasActive(), store.canSave()]).toEqual([true, true, true])
  })

  it('takes a served file onto a side, in file mode, as unsaved work', () => {
    const { store } = openComparison()
    store.mode = 'paste'
    store.markSaved()
    store.receive('right', fileAt('b.txt'))
    expect(store.right).toEqual(fileAt('b.txt'))
    expect([store.mode, store.diffSaved, store.left]).toEqual(['files', false, null])
  })

  it('refuses what main could not serve as text, saying why, and leaves the side as it was', () => {
    const { store } = openComparison()
    store.receive('left', { name: 'a.bin', error: 'binary' })
    expect(store.notice).toBe('"a.bin" looks like a binary file — only text files can be compared.')
    store.receive('left', { name: 'b.xlsx', error: 'xlsx', message: 'not a zip' })
    expect(store.notice).toBe('"b.xlsx" could not be read as a spreadsheet — not a zip.')
    store.receive('left', { name: 'folder', error: 'unreadable' })
    expect(store.notice).toBe('"folder" could not be read — is it a folder?')
    expect(store.left).toBeNull()
  })

  it('takes nothing for a pick that was closed, or a refusal with no wording', () => {
    const { store } = openComparison()
    store.receive('left', null)
    store.receive('left', undefined)
    store.receive('left', { name: 'x', error: 'denied' })
    expect([store.left, store.notice]).toEqual([null, null])
  })

  it('swaps its sides, which is unsaved work again', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    store.markSaved()
    store.swap()
    expect([store.left?.name, store.right?.name, store.diffSaved]).toEqual([
      'b.txt',
      'a.txt',
      false
    ])
  })

  it('is cleared of both sides, its counts and anything pasted', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    store.stats = { additions: 1, deletions: 2 }
    store.pasteLeft = 'x'
    store.pasteRight = 'y'
    store.pasteLeftFile = fileAt('p.txt')
    store.pasteRightFile = fileAt('q.txt')
    store.markSaved()
    store.clear()
    expect([store.left, store.right, store.stats, store.diffSaved]).toEqual([
      null,
      null,
      null,
      false
    ])
    expect([store.pasteLeft, store.pasteRight, store.pasteLeftFile, store.pasteRightFile]).toEqual([
      '',
      '',
      null,
      null
    ])
  })

  it('is identical only with both sides and a diff that found nothing', () => {
    const { store } = openComparison()
    store.stats = { additions: 0, deletions: 0 }
    expect(store.isIdentical()).toBe(false)
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    expect(store.isIdentical()).toBe(true)
    store.stats = { additions: 0, deletions: 1 }
    expect(store.isIdentical()).toBe(false)
    store.stats = { additions: 1, deletions: 0 }
    expect(store.isIdentical()).toBe(false)
    store.stats = null
    expect(store.isIdentical()).toBe(false)
  })
})

describe('the viewer a comparison is read by', () => {
  it('is the text one for nothing loaded and for text files', () => {
    const { store } = openComparison()
    expect([store.comparableKind(), store.leftComparable(), store.isSpreadsheet()]).toEqual([
      'text',
      null,
      false
    ])
    store.receive('left', fileAt('a.ts', 'const x = 1'))
    store.receive('right', fileAt('b.ts'))
    expect(store.comparableKind()).toBe('text')
    expect(store.leftComparable()).toEqual({
      kind: 'text',
      text: 'const x = 1',
      language: 'typescript'
    })
    expect(store.rightComparable()).toMatchObject({ kind: 'text', text: 'content of b.ts' })
  })

  it('is the grid for a workbook on either side', () => {
    const { store } = openComparison()
    store.receive('right', BOOK)
    expect([store.comparableKind(), store.isSpreadsheet()]).toEqual(['spreadsheet', true])
    expect(store.gridSheets()).toEqual({ left: [], right: BOOK.sheets })
    store.receive('left', BOOK)
    expect(store.gridSheets().left).toEqual(BOOK.sheets)
    store.semanticView = true
    expect(store.comparableKind()).toBe('spreadsheet')
  })

  it('is the streamed one where either side is too large to hold', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.receive('right', BIG)
    expect([store.comparableKind(), store.isStreamed()]).toEqual(['streamed', true])
    expect(store.rightComparable()).toEqual({
      kind: 'streamed',
      path: '/big/app.log',
      name: 'app.log',
      size: BIG.size
    })
    store.swap()
    expect(store.isStreamed()).toBe(true)
    store.receive('left', fileAt('c.txt'))
    expect([store.comparableKind(), store.isStreamed()]).toEqual(['text', false])
  })

  it('reads a streamed pair off disk, so both sides must be files there', () => {
    const { store } = openComparison()
    store.receive('left', BIG)
    expect(store.isStreamedPairReady()).toBe(false)
    store.receive('right', { path: null, name: 'Right (pasted)', content: 'typed' })
    expect(store.isStreamedPairReady()).toBe(false)
    store.receive('right', fileAt('small.txt'))
    expect(store.isStreamedPairReady()).toBe(true)
  })

  it('cannot save or share a streamed comparison, which would keep a copy of both files', () => {
    const { store } = openComparison()
    store.receive('left', BIG)
    store.receive('right', BIG)
    expect([store.isReady(), store.canSave(), store.hasUnsavedWork()]).toEqual([true, false, false])
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    expect(store.canSave()).toBe(true)
  })
})

describe('saved, and unsaved work', () => {
  it('has unsaved work where there is something to save that is not saved', () => {
    const { store } = openComparison()
    expect([store.hasUnsavedWork(), store.isSavedDiff()]).toEqual([false, false])
    store.markSaved()
    expect([store.hasUnsavedWork(), store.isSavedDiff()]).toEqual([false, false])
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    expect([store.hasUnsavedWork(), store.isSavedDiff()]).toEqual([true, false])
    store.markSaved()
    expect([store.hasUnsavedWork(), store.isSavedDiff()]).toEqual([false, true])
    store.receive('left', fileAt('c.txt'))
    expect([store.hasUnsavedWork(), store.isSavedDiff()]).toEqual([true, false])
  })

  it('keeps a snapshot of everything a saved diff reopens with', () => {
    const { store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    store.pasteLeft = 'pl'
    store.pasteRightName = 'named'
    store.renderSideBySide = false
    store.ignoreTrimWhitespace = true
    expect(store.snapshot()).toEqual({
      mode: 'files',
      left: fileAt('a.txt'),
      right: fileAt('b.txt'),
      pasteLeft: 'pl',
      pasteRight: '',
      pasteLeftFile: null,
      pasteRightFile: null,
      pasteLeftName: '',
      pasteRightName: 'named',
      renderSideBySide: false,
      ignoreTrimWhitespace: true,
      semanticView: false
    })
  })

  it('reopens a snapshot as a saved comparison, without the counts of the one before', () => {
    const { store } = openComparison()
    store.stats = { additions: 3, deletions: 4 }
    const kept = {
      mode: 'paste',
      left: null,
      right: null,
      pasteLeft: 'L',
      pasteRight: 'R',
      pasteLeftFile: fileAt('p.txt'),
      pasteRightFile: null,
      pasteLeftName: 'one',
      pasteRightName: 'two',
      renderSideBySide: false,
      ignoreTrimWhitespace: true,
      semanticView: false
    }
    store.restore(kept)
    expect(store.snapshot()).toEqual(kept)
    expect([store.stats, store.diffSaved, store.isSavedDiff()]).toEqual([null, true, true])
  })

  it('fills in what an older saved diff lacks', () => {
    const { store } = openComparison()
    store.renderSideBySide = false
    store.ignoreTrimWhitespace = true
    store.pasteLeft = 'stale'
    store.restore({ left: fileAt('a.txt'), right: fileAt('b.txt') })
    expect(store.snapshot()).toEqual({
      mode: 'files',
      left: fileAt('a.txt'),
      right: fileAt('b.txt'),
      pasteLeft: '',
      pasteRight: '',
      pasteLeftFile: null,
      pasteRightFile: null,
      pasteLeftName: '',
      pasteRightName: '',
      renderSideBySide: true,
      ignoreTrimWhitespace: false,
      semanticView: false
    })
  })

  it('says what happened after a save: when it expires, or that it is kept', async () => {
    const { store } = openComparison()
    await store.finishSave(false, 24)
    expect([store.diffSaved, store.notice]).toEqual([true, 'Saved — expires in 24 h.'])
    await store.finishSave(false, null)
    expect(store.notice).toBe('Saved — kept until you delete it.')
  })

  it('compares what was pasted once it is saved, and stays saved', async () => {
    const { store } = openComparison()
    store.mode = 'paste'
    store.pasteLeft = 'L'
    store.pasteRight = 'R'
    await store.finishSave(true)
    expect([store.mode, store.left?.content, store.right?.content, store.diffSaved]).toEqual([
      'files',
      'L',
      'R',
      true
    ])
  })
})
