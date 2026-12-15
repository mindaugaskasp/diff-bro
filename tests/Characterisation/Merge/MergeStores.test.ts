import { afterEach, describe, expect, it, vi } from 'vitest'
import { openWindow } from './viewSubject'

afterEach(() => vi.restoreAllMocks())

const RAW = 'head\n<<<<<<< HEAD\nreplicas: 5\n=======\nreplicas: 9\n>>>>>>> feature\ntail\n'
const OURS = 'head\nreplicas: 5\ntail\n'
const THEIRS = 'head\nreplicas: 9\ntail\n'
const ROWS = [
  { name: 'a.txt', dir: '', tally: 1, state: 'open' },
  { name: 'b.txt', dir: 'src', tally: 2, state: 'open' },
  { name: 'c.bin', dir: '', tally: 0, state: 'blocked' }
]

describe('a merge, as the window opens it', () => {
  it('starts with our side standing in every region, so the file is valid from the start', () => {
    const { merge } = openWindow()
    merge.begin({ content: RAW, ours: OURS, theirs: THEIRS, base: 'head\nreplicas: 1\ntail\n' })
    expect(merge.state()).toEqual({
      isOpen: true,
      fileName: '',
      position: 1,
      total: 1,
      oursName: '',
      theirsName: '',
      merged: OURS,
      ours: OURS,
      theirs: THEIRS,
      ancestor: 'head\nreplicas: 1\ntail\n',
      regionSpans: [{ line: 2, count: 1 }],
      regions: [{ ours: ['replicas: 5'], theirs: ['replicas: 9'], isResolved: false }],
      error: '',
      hasMixedEndings: false,
      isSaved: false,
      at: 0,
      remaining: 1,
      canSave: false,
      isWalkShown: false
    })
  })

  it('rebuilds the sides from the markers when git has none to give', () => {
    const { merge } = openWindow()
    merge.begin({ content: RAW })
    expect(merge.state()).toMatchObject({ ours: OURS, theirs: THEIRS, ancestor: null })
  })

  it('takes its name, its place in the walk and the branches from main', () => {
    const { merge } = openWindow()
    const walk = {
      fileName: 'b.txt',
      position: 2,
      total: 3,
      oursName: 'main',
      theirsName: 'feature'
    }
    merge.begin({ content: RAW, ...walk })
    expect(merge.state()).toMatchObject({ ...walk, isWalkShown: true })
  })

  it('says a file whose markers do not close cannot be read, and shows it as it is', () => {
    const { merge } = openWindow()
    const broken = 'head\n<<<<<<< HEAD\nours\n'
    merge.begin({ content: broken })
    expect(merge.state()).toMatchObject({
      error: 'unreadable',
      merged: broken,
      regions: [],
      regionSpans: [],
      ours: '',
      theirs: '',
      canSave: false
    })
  })

  it('treats a marker block a pristine side already holds as text', () => {
    const { merge } = openWindow()
    merge.begin({ content: RAW, ours: RAW, theirs: 'other\n' })
    expect(merge.state()).toMatchObject({ regions: [], merged: RAW, canSave: true })
  })

  it.each([
    ['a\r\nb\nc\r\n', true],
    ['a\nb\r\n', true],
    ['a\r\nb\r\n', false],
    ['a\nb\n', false],
    ['', false]
  ])('says whether %j mixes its line endings', (content, isMixed) => {
    const { merge } = openWindow()
    merge.begin({ content })
    expect(merge.state().hasMixedEndings).toBe(isMixed)
  })

  it('starts again on a second merge', async () => {
    const { merge } = openWindow()
    merge.begin({ content: RAW })
    merge.markResolved(0)
    await merge.isSaveDone()
    merge.begin({ content: RAW, total: 4 })
    expect(merge.state()).toMatchObject({
      isOpen: true,
      isSaved: false,
      remaining: 1,
      at: 0,
      total: 4
    })
  })
})

describe('working through a merge', () => {
  it('counts what is left, and can be saved once nothing is', () => {
    const { merge } = openWindow()
    merge.begin({ content: `${RAW}${RAW}` })
    expect(merge.state()).toMatchObject({ remaining: 2, canSave: false })
    merge.markResolved(1)
    expect(merge.state()).toMatchObject({ remaining: 1, canSave: false })
    merge.markResolved(0)
    merge.markResolved(7)
    expect(merge.state()).toMatchObject({ remaining: 0, canSave: true })
  })

  it('steps through the regions and round the ends', () => {
    const { merge } = openWindow()
    merge.begin({ content: `${RAW}${RAW}${RAW}` })
    merge.step(1)
    expect(merge.state().at).toBe(1)
    merge.step(2)
    expect(merge.state().at).toBe(0)
    merge.step(-1)
    expect(merge.state().at).toBe(2)
  })

  it('stays put with no region to step to', () => {
    const { merge } = openWindow()
    merge.begin({ content: 'plain\n' })
    merge.step(1)
    expect(merge.state().at).toBe(0)
  })
})

describe('ending a merge', () => {
  it('sends main the result as text, and closes once it is written', async () => {
    const { merge, main } = openWindow()
    merge.begin({ content: RAW })
    merge.markResolved(0)
    expect(await merge.isSaveDone()).toBe(true)
    expect(main.asked).toEqual([['save', OURS]])
    expect(merge.state()).toMatchObject({ isOpen: false, isSaved: true })
  })

  it('asks main for nothing while a region is undecided or the file is unreadable', async () => {
    const { merge, main } = openWindow()
    merge.begin({ content: RAW })
    expect(await merge.isSaveDone()).toBe(false)
    merge.begin({ content: '<<<<<<< HEAD\nunclosed\n' })
    expect(await merge.isSaveDone()).toBe(false)
    expect(main.asked).toEqual([])
    expect(merge.state().isOpen).toBe(true)
  })

  it('stays open and says so when main does not write it', async () => {
    const { merge, main } = openWindow()
    main.isSaved = false
    merge.begin({ content: RAW })
    merge.markResolved(0)
    expect(await merge.isSaveDone()).toBe(false)
    expect(merge.state()).toMatchObject({ isOpen: true, isSaved: false, error: 'write-failed' })
  })

  it('tells main it was declined when it is closed unsaved', async () => {
    const { merge, main } = openWindow()
    merge.begin({ content: RAW })
    await merge.close()
    expect(main.asked).toEqual([['cancel']])
    expect(merge.state().isOpen).toBe(false)
  })

  it('tells main nothing when it is closed after a save, or dismissed', async () => {
    const { merge, main } = openWindow()
    merge.begin({ content: RAW })
    merge.markResolved(0)
    await merge.isSaveDone()
    await merge.close()
    merge.begin({ content: RAW })
    merge.dismiss()
    expect(merge.state()).toMatchObject({ isOpen: false, isSaved: true })
    await merge.close()
    expect(main.asked).toEqual([['save', OURS]])
  })
})

describe('the files in conflict, listed', () => {
  it('starts closed, with no walk under way', () => {
    expect(openWindow().conflicts.state()).toEqual({
      rows: [],
      at: 0,
      isOpen: false,
      isLive: false,
      isDismissed: false,
      isBusy: false,
      error: '',
      remaining: 0,
      doneCount: 0,
      isWalk: false,
      current: null
    })
  })

  it('opens on the row main launched for when there is more than one file', () => {
    const { conflicts } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 1 })
    expect(conflicts.state()).toMatchObject({
      rows: ROWS,
      at: 1,
      isOpen: true,
      isLive: true,
      isWalk: true,
      remaining: 3,
      doneCount: 0,
      current: ROWS[1]
    })
  })

  it('stays closed for one file: a conflicts to choose from one is in the way', () => {
    const { conflicts } = openWindow()
    conflicts.begin({ conflicts: [ROWS[0]], at: 0 })
    expect(conflicts.state()).toMatchObject({ isOpen: false, isLive: true, isWalk: false })
    conflicts.show()
    expect(conflicts.state().isOpen).toBe(false)
  })

  it.each([
    [{ at: 2 }, 2],
    [{ conflicts: 'none', at: -4 }, 0],
    [{ conflicts: ROWS, at: 'x' }, 0],
    [null, 0],
    [{ conflicts: ROWS, at: -1 }, 0]
  ])('opens on the row main named, or the first, for %j', (shown, index) => {
    const { conflicts } = openWindow()
    conflicts.begin(shown)
    expect(conflicts.state().at).toBe(index)
    expect(conflicts.state().isLive).toBe(true)
  })

  it('selects a row that is there, and no other', () => {
    const { conflicts } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    conflicts.select(2)
    expect(conflicts.state().at).toBe(2)
    conflicts.select(3)
    conflicts.select(-1)
    expect(conflicts.state().at).toBe(2)
  })

  it('is not pushed back by the next launch once the reader put it away', () => {
    const { conflicts } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    conflicts.dismiss()
    expect(conflicts.state()).toMatchObject({ isOpen: false, isDismissed: true })
    conflicts.begin({ conflicts: ROWS, at: 1 })
    expect(conflicts.state().isOpen).toBe(false)
    conflicts.show()
    expect(conflicts.state()).toMatchObject({ isOpen: true, isDismissed: false })
  })

  it('can be closed to get at a row, and comes back at the next launch', () => {
    const { conflicts } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    conflicts.hide()
    expect(conflicts.state()).toMatchObject({ isOpen: false, isDismissed: false })
    conflicts.reveal()
    expect(conflicts.state().isOpen).toBe(true)
  })

  it('counts what is done and what is left', () => {
    const { conflicts } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    conflicts.markDone(1)
    conflicts.markDone(9)
    expect(conflicts.state()).toMatchObject({ remaining: 2, doneCount: 1 })
    expect(conflicts.state().rows[1]).toEqual({
      name: 'b.txt',
      dir: 'src',
      tally: 0,
      state: 'done'
    })
  })

  it('reads the rows again from main, and keeps its own when main sends none', async () => {
    const { conflicts, main } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    main.rows = [{ name: 'a.txt', dir: '', state: 'done', tally: 0 }]
    await conflicts.refresh()
    expect(conflicts.state().rows).toEqual([{ name: 'a.txt', dir: '', tally: 0, state: 'done' }])
    main.rows = null
    await conflicts.refresh()
    expect(conflicts.state().rows).toHaveLength(1)
  })

  it('ends the walk here and in main', async () => {
    const { conflicts, main } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    conflicts.dismiss()
    await conflicts.end()
    expect(conflicts.state()).toMatchObject({
      rows: [],
      isOpen: false,
      isLive: false,
      isDismissed: false
    })
    expect(main.asked).toEqual([['endWalk']])
  })
})

describe('answering a row from the conflicts', () => {
  it("asks main by the row's index, reads the rows again, and says whether the view's file went", async () => {
    const { conflicts, main } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    main.rows = ROWS
    main.taken = { isDone: true, isCurrent: true }
    expect(await conflicts.isViewFileTaken(1, 'theirs')).toBe(true)
    expect(main.asked).toEqual([['take', 1, 'theirs'], ['rows']])
    expect(conflicts.state()).toMatchObject({ error: '', isBusy: false })
    main.taken = { isDone: true }
    expect(await conflicts.isViewFileTaken(2, 'ours')).toBe(false)
  })

  it.each([
    ['gone', 'gone'],
    ['unreadable', 'take-failed'],
    [undefined, 'take-failed']
  ])('says a row refused as %j is %s', async (refusal, error) => {
    const { conflicts, main } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    main.taken = { isDone: false, ...(refusal === undefined ? {} : { refusal }) }
    expect(await conflicts.isViewFileTaken(0, 'ours')).toBe(false)
    expect(conflicts.state().error).toBe(error)
  })

  it('says a take failed when main answers nothing', async () => {
    const { conflicts, main } = openWindow()
    main.taken = null
    expect(await conflicts.isViewFileTaken(0, 'ours')).toBe(false)
    expect(conflicts.state().error).toBe('take-failed')
  })

  it('opens a row main can show, and says one it cannot is blocked', async () => {
    const { conflicts, main } = openWindow()
    conflicts.begin({ conflicts: ROWS, at: 0 })
    main.opened = { fileName: 'b.txt', content: RAW, position: 2, total: 3 }
    expect(await conflicts.openedRow(1)).toMatchObject({
      fileName: 'b.txt',
      content: RAW,
      position: 2
    })
    expect(conflicts.state().error).toBe('')
    main.opened = null
    expect(await conflicts.openedRow(2)).toBeNull()
    expect(conflicts.state().error).toBe('blocked')
    expect(main.asked).toEqual([
      ['open', 1],
      ['open', 2]
    ])
  })
})
