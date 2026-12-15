import { describe, expect, it } from 'vitest'
import {
  type Opened,
  type Stream,
  openStreamView,
  settle
} from '../../../../Characterisation/Comparison/streamSubject'

const sessionOf = (token: string): Opened => ({
  token,
  runs: Int32Array.from([1, 0, 3, 0, 3]),
  additions: 0,
  deletions: 0,
  isApproximate: false,
  leftLines: 3,
  rightLines: 3,
  isTruncated: false,
  maxLines: 2_000_000
})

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

// The legacy view filled its window from two places at once, each finding
// nothing held yet.
describe('the lines a streamed comparison reads on opening', () => {
  it('are asked of main once a side', async () => {
    const { desk } = openStreamView({ answers: [sessionOf('one')] }, 360, withBothSides)
    await settle()
    expect(desk.lineReads).toEqual([
      { token: 'one', side: 'left', from: 0, to: 3 },
      { token: 'one', side: 'right', from: 0, to: 3 }
    ])
  })
})

// The legacy view kept whatever a read answered, whichever pair it was
// asked for.
describe('lines read for a pair that has since been replaced', () => {
  it('are not shown as the lines of the pair that replaced it', async () => {
    const release: (() => void)[] = []
    const holdLines = async (): Promise<void> =>
      new Promise((resolve) => {
        release.push(resolve)
      })
    const answers = [sessionOf('old'), sessionOf('new')]
    const stream = openStreamView({ answers, holdLines, isTextTokened: true }, 360, withBothSides)
    await settle()
    stream.desk.holdLines = null
    stream.store.receive('right', bigFile('/big/c.log'))
    await settle()
    for (const free of release) free()
    await settle()
    expect(stream.view.rows.value.map((row) => row.leftText)).toEqual([
      'new:left-0',
      'new:left-1',
      'new:left-2'
    ])
  })
})

describe('a pair with lines on one side only', () => {
  it('reads nothing of the side that has none', async () => {
    const added = { ...sessionOf('one'), runs: Int32Array.from([0, 0, 0, 0, 2]), leftLines: 0 }
    const stream = openStreamView({ answers: [added] }, 360, withBothSides)
    await settle()
    expect(stream.desk.lineReads.map((read) => read.side)).toEqual(['right'])
    expect(stream.view.rows.value).toEqual([
      { status: 'ins', leftLine: null, rightLine: 0, leftText: null, rightText: 'right-0' },
      { status: 'ins', leftLine: null, rightLine: 1, leftText: null, rightText: 'right-1' }
    ])
  })
})

const failRead = async (): Promise<never> => Promise.reject(new Error('channel closed'))

describe('a read of lines that main throws on', () => {
  it('leaves the rows blank, and the next window still fills', async () => {
    const long = { ...sessionOf('one'), runs: Int32Array.from([1, 0, 5000, 0, 5000]) }
    const stream = openStreamView({ answers: [long], holdLines: failRead }, 360, withBothSides)
    await settle()
    expect(stream.view.rows.value[0]?.leftText).toBe('')
    stream.desk.holdLines = null
    await stream.scrollTo(18 * 1000)
    expect(stream.view.rows.value[0]?.leftText).toBe('left-992')
  })
})

describe('a pair whose left side has no path', () => {
  it('opens nothing, and says it is loading only once there is something to index', async () => {
    const stream = openStreamView({ answers: [sessionOf('one')] }, 360, (store) => {
      store.receive('right', bigFile('/big/b.log'))
    })
    expect(stream.view.isLoading.value).toBe(false)
    await settle()
    expect([stream.desk.opens, stream.desk.lineReads]).toEqual([[], []])
  })
})
