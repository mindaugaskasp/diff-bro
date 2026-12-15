import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISK_NOTICE_MS, NOTICE_MS, type Side, fileAt, openComparison } from './storeSubject'

const book = (rows: unknown[][]): Side => ({
  path: '/tmp/b.xlsx',
  name: 'b.xlsx',
  kind: 'spreadsheet',
  sheets: [{ name: 'S', rows }]
})

// A comparison of a.txt and b.txt, as they are on disk.
function followedPair(): ReturnType<typeof openComparison> {
  const opened = openComparison()
  opened.world.disk = { '/tmp/a.txt': fileAt('a.txt'), '/tmp/b.txt': fileAt('b.txt') }
  opened.store.receive('left', fileAt('a.txt'))
  opened.store.receive('right', fileAt('b.txt'))
  return opened
}

const UGLY = '{"a":1}'

function formattedPair(): ReturnType<typeof openComparison> {
  const opened = openComparison()
  opened.world.disk = { '/tmp/a.json': fileAt('a.json', UGLY), '/tmp/b.txt': fileAt('b.txt') }
  opened.store.receive('left', fileAt('a.json', UGLY))
  opened.store.receive('right', fileAt('b.txt'))
  opened.store.formatSide('left')
  return opened
}

describe('following files on disk', () => {
  it('reads each loaded file again, quietly, and changes nothing where nothing moved', async () => {
    const { store, world } = followedPair()
    store.markSaved()
    await store.refreshFromDisk()
    expect(world.reads).toEqual([
      { path: '/tmp/a.txt', isQuiet: true },
      { path: '/tmp/b.txt', isQuiet: true }
    ])
    expect([store.diskNotice, store.diffSaved, store.left]).toEqual([null, true, fileAt('a.txt')])
  })

  it('reloads a side that changed, says so, and is unsaved work again', async () => {
    const { store, world } = followedPair()
    store.markSaved()
    world.disk['/tmp/b.txt'] = fileAt('b.txt', 'changed')
    await store.refreshFromDisk()
    expect(store.right).toEqual(fileAt('b.txt', 'changed'))
    expect([store.diskNotice, store.diffSaved, store.notice]).toEqual([
      '"b.txt" changed on disk — diff reloaded.',
      false,
      null
    ])
  })

  it('says how many changed in one label where more than one did', async () => {
    const { store, world } = followedPair()
    world.disk = { '/tmp/a.txt': fileAt('a.txt', 'A2'), '/tmp/b.txt': fileAt('b.txt', 'B2') }
    await store.refreshFromDisk()
    expect(store.diskNotice).toBe('2 files changed on disk — diff reloaded.')
  })

  it('keeps the last state it read for a file that is gone, refused or closed', async () => {
    const { store, world } = followedPair()
    world.disk = { '/tmp/b.txt': { name: 'b.txt', error: 'binary' } }
    await store.refreshFromDisk()
    world.disk = { '/tmp/a.txt': null }
    await store.refreshFromDisk()
    expect([store.left, store.right, store.diskNotice]).toEqual([
      fileAt('a.txt'),
      fileAt('b.txt'),
      null
    ])
  })

  it('never reads a side that is not a file on disk', async () => {
    const { store, world } = openComparison()
    store.receive('left', { path: null, name: 'Left (pasted)', content: 'x' })
    store.pasteLeftFile = { name: 'typed', content: 'x', path: null }
    await store.refreshFromDisk()
    expect(world.reads).toEqual([])
  })

  it('follows a file dropped on a pasted side, kept in the shape that side holds', async () => {
    const { store, world } = openComparison()
    store.receivePasteFile('right', fileAt('p.txt'))
    world.disk['/tmp/p.txt'] = { ...fileAt('p.txt', 'changed'), size: 7 }
    await store.refreshFromDisk()
    expect(store.pasteRightFile).toEqual({ name: 'p.txt', content: 'changed', path: '/tmp/p.txt' })
    expect(store.diskNotice).toBe('"p.txt" changed on disk — diff reloaded.')
  })

  it('reloads a workbook whose grid changed, and leaves one that did not', async () => {
    const { store, world } = openComparison()
    store.receive('left', book([['a', 1]]))
    world.disk['/tmp/b.xlsx'] = book([['a', 1]])
    await store.refreshFromDisk()
    expect(store.diskNotice).toBeNull()
    world.disk['/tmp/b.xlsx'] = book([['a', 2]])
    await store.refreshFromDisk()
    expect([store.left, store.diskNotice]).toEqual([
      book([['a', 2]]),
      '"b.xlsx" changed on disk — diff reloaded.'
    ])
  })

  it('leaves a streamed side as it is', async () => {
    const { store, world } = openComparison()
    const big: Side = { path: '/big/app.log', name: 'app.log', kind: 'streamed', size: 5 }
    store.receive('left', big)
    world.disk['/big/app.log'] = { ...big, size: 9 }
    await store.refreshFromDisk()
    expect([store.left, store.diskNotice]).toEqual([big, null])
  })
})

describe('a side the app reformatted', () => {
  it('is kept while the file is as it was when it was formatted', async () => {
    const { store } = formattedPair()
    store.markSaved()
    await store.refreshFromDisk()
    expect([store.left?.content, store.diskNotice, store.diffSaved]).toEqual([
      '{\n  "a": 1\n}',
      null,
      true
    ])
  })

  it('is held where the file changed too, and says which, without claiming a reload', async () => {
    const { store, world } = formattedPair()
    store.markSaved()
    world.disk['/tmp/a.json'] = fileAt('a.json', '{"a":2}')
    await store.refreshFromDisk()
    expect(store.left?.content).toBe('{\n  "a": 1\n}')
    expect(store.diskNotice).toBe(
      '"a.json" changed on disk — your formatted copy was kept. Open it again to take the new one.'
    )
    expect(store.diffSaved).toBe(true)
  })

  it('is held beside a side that reloads, each said in the one label', async () => {
    const { store, world } = formattedPair()
    world.disk = { '/tmp/a.json': fileAt('a.json', '{"a":2}'), '/tmp/b.txt': fileAt('b.txt', 'B2') }
    await store.refreshFromDisk()
    expect(store.right?.content).toBe('B2')
    expect(store.diskNotice).toBe(
      '"b.txt" changed on disk — diff reloaded. "a.json" changed on disk — your formatted copy was kept. Open it again to take the new one.'
    )
  })

  it('follows the disk again once it is loaded from it', async () => {
    const { store, world } = formattedPair()
    store.receive('left', fileAt('a.json', UGLY))
    world.disk['/tmp/a.json'] = fileAt('a.json', '{"a":2}')
    await store.refreshFromDisk()
    expect(store.left?.content).toBe('{"a":2}')
  })
})

describe('what the store says', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows one notice at a time, each for five seconds from when it was shown', () => {
    const { store } = openComparison()
    store.showNotice('first')
    vi.advanceTimersByTime(NOTICE_MS - 1000)
    store.showNotice('second')
    vi.advanceTimersByTime(NOTICE_MS - 1)
    expect(store.notice).toBe('second')
    vi.advanceTimersByTime(1)
    expect(store.notice).toBeNull()
  })

  it('keeps the label of a file changed on disk up for ten seconds, apart from the notice', () => {
    const { store } = openComparison()
    expect(DISK_NOTICE_MS).toBe(10_000)
    store.showDiskNotice('moved')
    store.showNotice('toast')
    vi.advanceTimersByTime(NOTICE_MS)
    expect([store.notice, store.diskNotice]).toEqual([null, 'moved'])
    store.showDiskNotice('moved again')
    vi.advanceTimersByTime(DISK_NOTICE_MS - 1)
    expect(store.diskNotice).toBe('moved again')
    vi.advanceTimersByTime(1)
    expect(store.diskNotice).toBeNull()
  })

  it('drops that label for good when it is dismissed', () => {
    const { store } = openComparison()
    store.showDiskNotice('moved')
    store.dismissDiskNotice()
    expect(store.diskNotice).toBeNull()
    store.showDiskNotice('later')
    vi.advanceTimersByTime(DISK_NOTICE_MS - 1)
    expect(store.diskNotice).toBe('later')
  })

  it('forgets what the command line was refused, and the files it covered', () => {
    const { store } = openComparison()
    store.cliBlocked = { message: 'every tab is in use' }
    store.blockedFiles = ['a', 'b']
    store.dismissCliBlocked()
    expect([store.cliBlocked, store.blockedFiles]).toEqual([null, []])
  })
})
