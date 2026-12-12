import { describe, expect, it } from 'vitest'
import { type ComparisonStore, type Side, fileAt, openComparison } from './storeSubject'

const BIG: Side = {
  path: '/big/app.log',
  name: 'app.log',
  kind: 'streamed',
  size: 60 * 1024 * 1024
}
const BOOK: Side = { path: '/tmp/b.xlsx', name: 'b.xlsx', kind: 'spreadsheet', sheets: [] }

const names = (store: ComparisonStore): (string | undefined)[] => [
  store.left?.name,
  store.right?.name
]

// A store holding a complete comparison of a.txt and b.txt, and a disk
// with files c.txt, d.txt and e.txt to drop on it.
function loadedComparison(): ReturnType<typeof openComparison> {
  const opened = openComparison()
  for (const name of ['c.txt', 'd.txt', 'e.txt']) opened.world.disk[`/tmp/${name}`] = fileAt(name)
  opened.store.receive('left', fileAt('a.txt'))
  opened.store.receive('right', fileAt('b.txt'))
  return opened
}

describe('picking a file for a side', () => {
  it('loads it where nothing would be lost', async () => {
    const { store, world } = openComparison()
    world.picks = [fileAt('a.txt'), fileAt('b.txt'), null]
    await store.pick('left')
    await store.pick('right')
    expect(names(store)).toEqual(['a.txt', 'b.txt'])
    await store.pick('left')
    expect([names(store), store.pendingPick]).toEqual([['a.txt', 'b.txt'], null])
  })

  it('asks before replacing a side of a complete comparison that is not saved', async () => {
    const { store, world } = loadedComparison()
    world.picks = [fileAt('c.txt')]
    await store.pick('left')
    expect(names(store)).toEqual(['a.txt', 'b.txt'])
    expect(store.pendingPick).toEqual({ side: 'left', file: fileAt('c.txt') })
    store.confirmPick()
    expect([names(store), store.pendingPick]).toEqual([['c.txt', 'b.txt'], null])
  })

  it('does not ask over a saved comparison, or for a file main refused', async () => {
    const { store, world } = loadedComparison()
    world.picks = [{ name: 'x.bin', error: 'binary' }, fileAt('c.txt')]
    await store.pick('left')
    expect([store.pendingPick, store.notice]).toEqual([
      null,
      '"x.bin" looks like a binary file — only text files can be compared.'
    ])
    store.markSaved()
    await store.pick('right')
    expect([names(store), store.pendingPick]).toEqual([['a.txt', 'c.txt'], null])
  })

  it('keeps the comparison where the answer is no', async () => {
    const { store, world } = loadedComparison()
    world.picks = [fileAt('c.txt')]
    await store.pick('left')
    store.cancelPick()
    store.confirmPick()
    expect([names(store), store.pendingPick]).toEqual([['a.txt', 'b.txt'], null])
  })

  it('saves first where asked: the pick waits for the save, then lands', async () => {
    const { store, world } = loadedComparison()
    world.picks = [fileAt('c.txt')]
    await store.pick('right')
    store.pickAfterSaving()
    expect([store.pendingPick, store.pickAfterSave, store.showSaveDialog]).toEqual([
      null,
      { side: 'right', file: fileAt('c.txt') },
      true
    ])
    await store.finishSave(false, null)
    expect([names(store), store.pickAfterSave, store.notice]).toEqual([
      ['a.txt', 'c.txt'],
      null,
      'Saved. Loading the file…'
    ])
    store.finishPickAfterSave()
    expect(names(store)).toEqual(['a.txt', 'c.txt'])
  })

  it('reads a path dropped on a side straight onto it', async () => {
    const { store, world } = openComparison()
    world.disk['/tmp/a.txt'] = fileAt('a.txt')
    await store.drop('right', '/tmp/a.txt')
    expect([names(store), world.reads]).toEqual([
      [undefined, 'a.txt'],
      [{ path: '/tmp/a.txt', isQuiet: false }]
    ])
  })
})

describe('dropping files on the comparison', () => {
  it('fills the first empty side with one, and both with two, in the order dropped', async () => {
    const { store, world } = openComparison()
    for (const name of ['a.txt', 'b.txt', 'c.txt']) world.disk[`/tmp/${name}`] = fileAt(name)
    await store.dropFiles([])
    await store.dropFiles(['/tmp/a.txt'])
    expect(names(store)).toEqual(['a.txt', undefined])
    await store.dropFiles(['/tmp/b.txt'])
    expect(names(store)).toEqual(['a.txt', 'b.txt'])
    store.clear()
    await store.dropFiles(['/tmp/b.txt', '/tmp/a.txt', '/tmp/c.txt'])
    expect(names(store)).toEqual(['b.txt', 'a.txt'])
  })

  it('fills the right first where only the left is empty of the two', async () => {
    const { store, world } = openComparison()
    world.disk['/tmp/a.txt'] = fileAt('a.txt')
    store.receive('left', fileAt('held.txt'))
    await store.dropFiles(['/tmp/a.txt'])
    expect(names(store)).toEqual(['held.txt', 'a.txt'])
  })

  it('takes a file that was read already as it is, and reads only a path', async () => {
    const { store, world } = openComparison()
    world.disk['/tmp/a.txt'] = fileAt('a.txt')
    await store.dropFiles([fileAt('given.txt'), '/tmp/a.txt'])
    expect([names(store), world.reads.map((read) => read.path)]).toEqual([
      ['given.txt', 'a.txt'],
      ['/tmp/a.txt']
    ])
  })

  it('puts one file on the side it was dropped on, without asking', async () => {
    const { store } = loadedComparison()
    await store.dropFiles(['/tmp/c.txt'], 'right')
    expect([names(store), store.pendingReplace]).toEqual([['a.txt', 'c.txt'], null])
  })

  it('asks before replacing a complete comparison that is not saved, keeping two files at most', async () => {
    const { store } = loadedComparison()
    await store.dropFiles(['/tmp/c.txt', '/tmp/d.txt', '/tmp/e.txt'])
    expect([names(store), store.pendingReplace]).toEqual([
      ['a.txt', 'b.txt'],
      ['/tmp/c.txt', '/tmp/d.txt']
    ])
    await store.confirmReplace()
    expect([names(store), store.pendingReplace]).toEqual([['c.txt', 'd.txt'], null])
  })

  it('starts over on the left with one file, once the answer is yes', async () => {
    const { store } = loadedComparison()
    store.pasteLeft = 'stale'
    await store.dropFiles(['/tmp/c.txt'])
    await store.confirmReplace()
    expect([names(store), store.pasteLeft]).toEqual([['c.txt', undefined], ''])
    await store.confirmReplace()
    expect(names(store)).toEqual(['c.txt', undefined])
  })

  it('replaces a saved comparison without asking', async () => {
    const { store } = loadedComparison()
    store.markSaved()
    await store.dropFiles(['/tmp/c.txt', '/tmp/d.txt'])
    expect([names(store), store.pendingReplace, store.diffSaved]).toEqual([
      ['c.txt', 'd.txt'],
      null,
      false
    ])
  })

  it('keeps the comparison where the answer is no', async () => {
    const { store } = loadedComparison()
    await store.dropFiles(['/tmp/c.txt'])
    store.cancelReplace()
    await store.confirmReplace()
    expect([names(store), store.pendingReplace]).toEqual([['a.txt', 'b.txt'], null])
  })

  it('saves first where asked: the files wait for the save, then load', async () => {
    const { store } = loadedComparison()
    await store.dropFiles(['/tmp/c.txt', '/tmp/d.txt'])
    store.replaceAfterSaving()
    expect([store.pendingReplace, store.replaceAfterSave, store.showSaveDialog]).toEqual([
      null,
      ['/tmp/c.txt', '/tmp/d.txt'],
      true
    ])
    await store.finishSave(false, 24)
    expect([names(store), store.replaceAfterSave, store.notice]).toEqual([
      ['c.txt', 'd.txt'],
      null,
      'Saved. Loading the dropped file…'
    ])
    await store.finishReplaceAfterSave()
    expect(names(store)).toEqual(['c.txt', 'd.txt'])
  })
})

describe('pasting', () => {
  it('switches between the two inputs and the comparison', () => {
    const { store } = openComparison()
    store.togglePasteMode()
    expect(store.mode).toBe('paste')
    store.togglePasteMode()
    expect(store.mode).toBe('files')
  })

  it('has something to save, and is active, once anything is typed or dropped', () => {
    const { store } = openComparison()
    store.mode = 'paste'
    expect([store.canSave(), store.hasActive()]).toEqual([false, false])
    store.pasteRight = 'typed'
    expect([store.canSave(), store.hasActive()]).toEqual([true, true])
    store.pasteRight = ''
    store.pasteLeftFile = fileAt('p.txt')
    expect([store.canSave(), store.hasActive()]).toEqual([true, true])
    store.pasteLeftFile = null
    store.receive('left', fileAt('a.txt'))
    store.mode = 'paste'
    expect([store.canSave(), store.hasActive()]).toEqual([false, false])
  })

  it('compares what was typed, each side under its name or its placeholder', () => {
    const { store } = openComparison()
    store.mode = 'paste'
    store.pasteLeft = 'L'
    store.pasteRight = 'R'
    store.pasteRightName = '  staging   body '
    store.markSaved()
    store.comparePasted()
    expect(store.left).toEqual({ path: null, name: 'Left (pasted)', content: 'L' })
    expect(store.right).toEqual({ path: null, name: 'staging body', content: 'R' })
    expect([store.mode, store.diffSaved]).toEqual(['files', false])
  })

  it('compares typed text against a file dropped on the other side, which keeps its own name', () => {
    const { store } = openComparison()
    store.mode = 'paste'
    store.pasteLeft = 'typed'
    store.pasteLeftName = 'ignored for a file'
    store.receivePasteFile('left', fileAt('a.txt'))
    store.receivePasteFile('right', { name: 'b.txt', content: 'B' })
    store.comparePasted()
    expect(store.left).toEqual({ path: null, name: 'a.txt', content: 'content of a.txt' })
    expect(store.right).toEqual({ path: null, name: 'b.txt', content: 'B' })
  })

  it('keeps a dropped file as its name, its text and where it is, without leaving the inputs', () => {
    const { store } = openComparison()
    store.mode = 'paste'
    store.receivePasteFile('right', { ...fileAt('a.txt'), size: 9 })
    expect(store.pasteRightFile).toEqual({
      name: 'a.txt',
      content: 'content of a.txt',
      path: '/tmp/a.txt'
    })
    store.receivePasteFile('left', { name: 'b.txt', content: 'B' })
    expect(store.pasteLeftFile).toEqual({ name: 'b.txt', content: 'B', path: null })
    expect(store.mode).toBe('paste')
    store.clearPasteFile('right')
    store.clearPasteFile('left')
    expect([store.pasteLeftFile, store.pasteRightFile]).toEqual([null, null])
  })

  it('refuses what cannot be pasted against, saying why', () => {
    const { store } = openComparison()
    store.receivePasteFile('left', { name: 'a.bin', error: 'binary' })
    expect(store.notice).toBe('"a.bin" looks like a binary file — only text files can be compared.')
    store.receivePasteFile('left', BOOK)
    expect(store.notice).toBe(
      '"b.xlsx" is a spreadsheet — open it as a file comparison, not in paste mode.'
    )
    store.receivePasteFile('left', BIG)
    expect(store.notice).toBe(
      '"app.log" is too large to paste against — compare it with another file instead.'
    )
    store.showNotice('kept')
    store.receivePasteFile('left', { name: 'x', error: 'denied' })
    store.receivePasteFile('left', null)
    expect([store.pasteLeftFile, store.notice]).toEqual([null, 'kept'])
  })

  it('picks a file for one side', async () => {
    const { store, world } = openComparison()
    world.picks = [fileAt('a.txt'), null]
    await store.pastePickFile('right')
    await store.pastePickFile('left')
    expect([store.pasteRightFile?.name, store.pasteLeftFile]).toEqual(['a.txt', null])
  })
})
