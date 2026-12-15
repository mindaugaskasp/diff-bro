import { describe, expect, it } from 'vitest'
import { type Opened, type Stream, openStreamView, settle } from './streamSubject'

const ROW = 18

// Three lines the same, two changed against one, two the same.
const RUNS = Int32Array.from([1, 0, 3, 0, 3, 0, 3, 2, 3, 1, 1, 5, 2, 4, 2])

const openedAs = (token: string, over: Partial<Opened> = {}): Opened => ({
  token,
  runs: RUNS,
  additions: 1,
  deletions: 2,
  isApproximate: false,
  leftLines: 7,
  rightLines: 6,
  isTruncated: false,
  maxLines: 2_000_000,
  ...over
})

const longRun = (lines: number): Int32Array => Int32Array.from([1, 0, lines, 0, lines])

const bigFile = (path: string): { path: string; name: string; kind: string; size: number } => ({
  path,
  name: path.slice(path.lastIndexOf('/') + 1),
  kind: 'streamed',
  size: 900_000_000
})

function withBothSides(store: Stream['store']): void {
  store.receive('left', bigFile('/big/a.log'))
  store.receive('right', bigFile('/big/b.log'))
}

async function openPair(
  answers: Stream['desk']['answers'] = [openedAs('one')],
  clientHeight = 360
): Promise<Stream> {
  const stream = openStreamView({ answers }, clientHeight, withBothSides)
  await settle()
  return stream
}

// Opens that wait to be released, in the order they were asked.
function heldOpens(): { release: (() => void)[]; hold: () => Promise<void> } {
  const release: (() => void)[] = []
  const hold = async (): Promise<void> =>
    new Promise((resolve) => {
      release.push(resolve)
    })
  return { release, hold }
}

type Read = Stream['desk']['lineReads'][number]

// Each span asked of main, once: whether one is asked twice is not this
// suite's to say.
const spansRead = (reads: readonly Read[]): string[] => [
  ...new Set(
    reads.map((read) => `${read.token} ${read.side} ${read.from.toString()}-${read.to.toString()}`)
  )
]

describe('a streamed comparison, opened', () => {
  it('asks main to index both paths once, and takes its alignment', async () => {
    const { view, desk } = await openPair()
    expect(desk.opens).toEqual([['/big/a.log', '/big/b.log']])
    expect(view.total.value).toBe(7)
    expect([view.isLoading.value, view.error.value]).toEqual([false, null])
  })

  it('says what main said of the two files, and nothing of the session', async () => {
    const { view } = await openPair([openedAs('one', { isApproximate: true, isTruncated: true })])
    expect(view.summary.value).toEqual({
      additions: 1,
      deletions: 2,
      isApproximate: true,
      leftLines: 7,
      rightLines: 6,
      isTruncated: true,
      maxLines: 2_000_000
    })
  })

  it('gives the toolbar its counts, which no editor is there to give', async () => {
    const { store } = await openPair()
    expect(store.stats).toEqual({ additions: 1, deletions: 2 })
  })

  it('is loading while main indexes, and not after', async () => {
    const { release, hold } = heldOpens()
    const { view } = openStreamView({ answers: [openedAs('one')], hold }, 360, withBothSides)
    await settle()
    expect([view.isLoading.value, view.total.value, view.summary.value]).toEqual([true, 0, null])
    for (const free of release) free()
    await settle()
    expect([view.isLoading.value, view.total.value]).toEqual([false, 7])
  })
})

describe('a streamed comparison with a side that has no path', () => {
  it('opens nothing and is not loading', async () => {
    const { view, desk } = openStreamView({ answers: [openedAs('one')] }, 360, (store) => {
      store.receive('left', bigFile('/big/a.log'))
    })
    await settle()
    expect([desk.opens, view.isLoading.value, view.total.value, view.rows.value]).toEqual([
      [],
      false,
      0,
      []
    ])
  })

  it('opens as soon as the other side has one', async () => {
    const { store, desk, view } = openStreamView({ answers: [openedAs('one')] }, 360, (given) => {
      given.receive('left', bigFile('/big/a.log'))
    })
    await settle()
    store.receive('right', bigFile('/big/b.log'))
    await settle()
    expect([desk.opens.length, view.total.value]).toEqual([1, 7])
  })
})

describe('a streamed comparison main refuses', () => {
  it('says why, and shows no rows, counts or summary', async () => {
    const { view, store, desk } = await openPair([{ error: 'not-permitted' }])
    expect([view.error.value, view.total.value, view.summary.value, store.stats]).toEqual([
      'not-permitted',
      0,
      null,
      null
    ])
    expect([view.isLoading.value, desk.lineReads]).toEqual([false, []])
  })

  it('is unreadable where main says nothing', async () => {
    const { view } = await openPair([null])
    expect(view.error.value).toBe('unreadable')
  })

  it('forgets the refusal when the next pair opens', async () => {
    const { view, store } = await openPair([{ error: 'unreadable' }, openedAs('two')])
    store.receive('right', bigFile('/big/c.log'))
    await settle()
    expect([view.error.value, view.total.value]).toEqual([null, 7])
  })
})

describe('the rows of a streamed comparison', () => {
  it('are the lines of each side with their text, and nothing where a side has none', async () => {
    const { view } = await openPair()
    expect(view.rows.value).toEqual([
      { status: 'same', leftLine: 0, rightLine: 0, leftText: 'left-0', rightText: 'right-0' },
      { status: 'same', leftLine: 1, rightLine: 1, leftText: 'left-1', rightText: 'right-1' },
      { status: 'same', leftLine: 2, rightLine: 2, leftText: 'left-2', rightText: 'right-2' },
      { status: 'chg', leftLine: 3, rightLine: 3, leftText: 'left-3', rightText: 'right-3' },
      { status: 'del', leftLine: 4, rightLine: null, leftText: 'left-4', rightText: null },
      { status: 'same', leftLine: 5, rightLine: 4, leftText: 'left-5', rightText: 'right-4' },
      { status: 'same', leftLine: 6, rightLine: 5, leftText: 'left-6', rightText: 'right-5' }
    ])
  })

  it('are read from main by the session, one span a side', async () => {
    const { desk } = await openPair()
    expect(spansRead(desk.lineReads)).toEqual(['one left 0-7', 'one right 0-6'])
  })

  it('are blank, and still rows, where main cannot read their lines', async () => {
    const stream = openStreamView(
      { answers: [openedAs('one')], isLineReadBroken: true },
      360,
      withBothSides
    )
    await settle()
    expect(stream.view.rows.value.map((row) => [row.leftText, row.rightText])).toEqual([
      ['', ''],
      ['', ''],
      ['', ''],
      ['', ''],
      ['', null],
      ['', ''],
      ['', '']
    ])
  })

  it('say when they hold their text, by a revision the picture waits for', async () => {
    const stream = openStreamView({ answers: [openedAs('one')] }, 360, withBothSides)
    const before = stream.store.diffRevision
    await settle()
    expect(stream.store.diffRevision).toBeGreaterThan(before)
  })
})

describe('the window of a streamed comparison', () => {
  it('is only the rows in view, with the rest stood in for', async () => {
    const { view } = await openPair([openedAs('one', { runs: longRun(10_000) })])
    expect(view.window.value).toEqual({ start: 0, end: 36, padTop: 0, padBottom: 9964 * ROW })
    expect(view.rows.value).toHaveLength(36)
  })

  it('follows the scroll, and reads the lines that came into view', async () => {
    const stream = await openPair([openedAs('one', { runs: longRun(10_000) })])
    await stream.scrollTo(1000 * ROW)
    expect(stream.view.window.value.start).toBe(992)
    expect(stream.view.rows.value[0]).toMatchObject({ leftLine: 992, leftText: 'left-992' })
    expect(spansRead(stream.desk.lineReads)).toEqual([
      'one left 0-36',
      'one right 0-36',
      'one left 992-1028',
      'one right 992-1028'
    ])
  })

  it('does not read again what it holds', async () => {
    const stream = await openPair([openedAs('one', { runs: longRun(10_000) })])
    await stream.scrollTo(1000 * ROW)
    const readsBefore = stream.desk.lineReads.length
    await stream.scrollTo(0)
    await stream.scrollTo(1000 * ROW)
    expect(stream.desk.lineReads).toHaveLength(readsBefore)
  })

  it('asks main for four hundred lines at most at a time', async () => {
    const { desk } = await openPair([openedAs('one', { runs: longRun(10_000) })], 900 * ROW)
    expect(spansRead(desk.lineReads.filter((read) => read.side === 'left'))).toEqual([
      'one left 0-400',
      'one left 400-800',
      'one left 800-916'
    ])
  })

  it('lets go of what it holds past twenty thousand lines a side, and reads again', async () => {
    const stream = await openPair([openedAs('one', { runs: longRun(100_000) })], 380 * ROW)
    for (let page = 1; page <= 52; page += 1) await stream.scrollTo(page * 400 * ROW)
    const readsBefore = stream.desk.lineReads.length
    await stream.scrollTo(0)
    const again = stream.desk.lineReads.slice(readsBefore).filter((read) => read.side === 'left')
    expect(spansRead(again)).toEqual(['one left 0-396'])
  })

  it('draws its rows at the zoom of every other comparison', async () => {
    const stream = await openPair([openedAs('one', { runs: longRun(10_000) })])
    expect(stream.view.rowHeight.value).toBe(ROW)
    stream.setZoom(2)
    await settle()
    expect(stream.view.rowHeight.value).toBe(2 * ROW)
    expect(stream.view.window.value).toEqual({
      start: 0,
      end: 26,
      padTop: 0,
      padBottom: 9974 * 2 * ROW
    })
  })
})

describe('a streamed comparison whose files change', () => {
  it('closes the session it had, and opens the new pair with nothing kept', async () => {
    const stream = await openPair([openedAs('one'), openedAs('two', { runs: longRun(3) })])
    stream.store.receive('right', bigFile('/big/c.log'))
    await settle()
    expect(stream.desk.closed).toEqual(['one'])
    expect(stream.desk.opens[1]).toEqual(['/big/a.log', '/big/c.log'])
    expect(stream.view.total.value).toBe(3)
    expect(spansRead(stream.desk.lineReads).slice(2)).toEqual(['two left 0-3', 'two right 0-3'])
  })

  it('does not let a slow index land on the pair that replaced it', async () => {
    const { release, hold } = heldOpens()
    const answers = [openedAs('slow'), openedAs('fast', { runs: longRun(3), leftLines: 3 })]
    const stream = openStreamView({ answers, hold }, 360, withBothSides)
    await settle()
    stream.store.receive('right', bigFile('/big/c.log'))
    await settle()
    release[1]?.()
    await settle()
    release[0]?.()
    await settle()
    expect([stream.view.total.value, stream.view.summary.value?.leftLines]).toEqual([3, 3])
    expect(stream.desk.lineReads.every((read) => read.token === 'fast')).toBe(true)
  })

  it('closes its session when its component goes', async () => {
    const stream = await openPair()
    stream.unmount()
    expect(stream.desk.closed).toEqual(['one'])
  })

  it('has no session to close where none was opened', async () => {
    const stream = await openPair([{ error: 'unreadable' }])
    stream.unmount()
    expect(stream.desk.closed).toEqual([])
  })
})
