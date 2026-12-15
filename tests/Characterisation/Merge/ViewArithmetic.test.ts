import { describe, expect, it } from 'vitest'
import {
  columnsOf,
  dividerAt,
  gridColumns,
  lineOf,
  linesOf,
  readableSplit,
  sideSpans,
  stepOf,
  takeButtons,
  touchedRegions,
  wordTints
} from './textSubject'

const REGION = { ours: ['a', 'b'], theirs: ['c'] }

describe("what an answer puts in a region's place", () => {
  it.each([
    ['ours', ['a', 'b']],
    ['theirs', ['c']],
    ['both', ['a', 'b', 'c']],
    ['neither', []]
  ])('is %s', (choice, lines) => {
    expect(linesOf(REGION, choice)).toEqual(lines)
  })

  it.each([['mine'], [''], [null], [undefined]])(
    'is nothing at all for the answer %j',
    (choice) => {
      expect(linesOf(REGION, choice)).toBeNull()
    }
  )
})

describe('what differs inside a line', () => {
  it.each([
    ['replicas: 5', 'replicas: 9', [11, 12], [11, 12]],
    ['port = 80', 'port = 8080', [10, 10], [10, 12]],
    ['abc', 'xbc', [1, 2], [1, 2]],
    ['abc', 'abx', [3, 4], [3, 4]],
    ['', 'new', [1, 1], [1, 4]],
    ['aXa', 'aa', [2, 3], [2, 2]],
    ['same same', 'same', [5, 10], [5, 5]]
  ])(
    'between %j and %j is the columns %j and %j',
    (...[ours, theirs, oursColumns, theirsColumns]) => {
      expect(columnsOf(ours, theirs)).toEqual({ ours: oursColumns, theirs: theirsColumns })
    }
  )

  it('is nothing for two lines that agree', () => {
    expect(columnsOf('same', 'same')).toBeNull()
    expect(columnsOf('', '')).toBeNull()
  })

  it('is tinted line by line when both sides have as many lines', () => {
    const region = { ours: ['keep', 'replicas: 5', 'x'], theirs: ['keep', 'replicas: 9', 'y'] }
    expect(wordTints(region)).toEqual({
      ours: [
        { row: 1, span: [11, 12] },
        { row: 2, span: [1, 2] }
      ],
      theirs: [
        { row: 1, span: [11, 12] },
        { row: 2, span: [1, 2] }
      ]
    })
  })

  it.each([
    [{ ours: ['a', 'b'], theirs: ['c'] }],
    [{ ours: [], theirs: [] }],
    [{ ours: [], theirs: ['c'] }],
    [null]
  ])('is not tinted for the region %j', (region) => {
    expect(wordTints(region)).toEqual({ ours: [], theirs: [] })
  })
})

describe('where a region sits in a side pane', () => {
  const side = 'head\nx\nmid\nx\ntail\n'

  it('is where its lines next occur, at or after a line', () => {
    expect(lineOf(side, ['x'])).toBe(2)
    expect(lineOf(side, ['x'], 2)).toBe(2)
    expect(lineOf(side, ['x'], 3)).toBe(4)
    expect(lineOf(side, ['mid', 'x', 'tail'])).toBe(3)
    expect(lineOf(side, ['x'], 5)).toBeNull()
    expect(lineOf(side, ['x'], -3)).toBe(2)
    expect(lineOf(side, ['nowhere'])).toBeNull()
    expect(lineOf(side, [])).toBeNull()
    expect(lineOf('', ['x'])).toBeNull()
  })

  it('is found in a CRLF side', () => {
    expect(lineOf('head\r\nx\r\ntail\r\n', ['x', 'tail'])).toBe(2)
  })

  it('gives two identical regions each their own place, in order', () => {
    const regions = [
      { ours: ['x'], theirs: ['y'] },
      { ours: ['x'], theirs: ['z'] }
    ]
    expect(sideSpans(side, regions, 'ours')).toEqual([
      { line: 2, count: 1 },
      { line: 4, count: 1 }
    ])
    expect(sideSpans(side, regions, 'theirs')).toEqual([null, null])
  })

  it('has no place for a region the side deleted, and carries on after it', () => {
    const regions = [
      { ours: [], theirs: ['y'] },
      { ours: ['mid', 'x'], theirs: ['z'] }
    ]
    expect(sideSpans(side, regions, 'ours')).toEqual([null, { line: 3, count: 2 }])
    expect(sideSpans(side, [], 'ours')).toEqual([])
  })
})

const topOf = (line: number): number => (line - 1) * 20

describe('the take buttons over a pane', () => {
  const spans = [{ line: 2, count: 1 }, null, { line: 10, count: 2 }, { line: 40, count: 1 }]

  it('puts one at the top of each region the side holds and the pane shows', () => {
    expect(takeButtons({ spans, topOf, scrollTop: 0, height: 400, current: 2 })).toEqual([
      { index: 0, top: 20, isDim: true },
      { index: 2, top: 180, isDim: false }
    ])
  })

  it('follows the scroll, and keeps one that straddles the top edge', () => {
    const view = { spans, topOf, height: 400, current: 0 }
    expect(
      takeButtons({ ...view, scrollTop: 30 }).map((button) => [button.index, button.top])
    ).toEqual([
      [0, -10],
      [2, 150]
    ])
    expect(takeButtons({ ...view, scrollTop: 31 }).map((button) => button.index)).toEqual([2])
    expect(
      takeButtons({ ...view, scrollTop: 380 }).map((button) => [button.index, button.top])
    ).toEqual([[3, 400]])
    expect(takeButtons({ ...view, scrollTop: 379.4 }).map((button) => button.index)).toEqual([])
  })

  it('rounds to whole pixels, and has none when there are no regions', () => {
    const view = { topOf: (): number => 10.6, scrollTop: 0, height: 100, current: 0 }
    expect(takeButtons({ ...view, spans: [{ line: 1, count: 1 }] })[0]?.top).toBe(11)
    expect(takeButtons({ ...view, spans: [] })).toEqual([])
    expect(takeButtons({ ...view, spans: null })).toEqual([])
  })
})

describe('which regions were typed in', () => {
  it('is those that read differently and are not answered yet', () => {
    expect(touchedRegions([false, false, true], ['a', 'x', 'y'], ['a', 'b', 'c'])).toEqual([1])
    expect(touchedRegions([false, false], ['x', 'y'], ['a', 'b'])).toEqual([0, 1])
    expect(touchedRegions([false], ['same'], ['same'])).toEqual([])
    expect(touchedRegions([], [], [])).toEqual([])
  })
})

describe('stepping through the regions by key', () => {
  it('goes on with F7 and back with Shift F7', () => {
    expect(stepOf({ key: 'F7' })).toBe(1)
    expect(stepOf({ key: 'F7', shiftKey: true })).toBe(-1)
  })

  it.each([
    [{ key: 'F7', ctrlKey: true }],
    [{ key: 'F7', metaKey: true }],
    [{ key: 'F7', altKey: true }],
    [{ key: 'F8' }],
    [{ key: 'f7' }],
    [{ key: 'ArrowDown' }]
  ])('does not step for %j', (key) => {
    expect(stepOf(key)).toBe(0)
  })
})

describe("the panes' widths", () => {
  it('keeps a divider inside the pair it separates', () => {
    expect(dividerAt(0.6, 0.3)).toBe(0.3)
    expect(dividerAt(0.6, 0.01)).toBe(0.12)
    expect(dividerAt(0.6, 0.59)).toBeCloseTo(0.48)
  })

  it.each([
    [1 / 3, 1 / 3],
    [0.9, 0.9],
    [0, 0],
    [0.5, 0.5],
    [-1, 2]
  ])('makes three readable panes out of %d and %d', (ours, merged) => {
    const split = readableSplit(ours, merged)
    for (const width of [split.ours, split.merged, 1 - split.ours - split.merged]) {
      expect(width).toBeGreaterThanOrEqual(0.12 - 1e-9)
    }
  })

  it('leaves a readable split as it is, and clamps one that is not', () => {
    expect(readableSplit(0.25, 0.5)).toEqual({ ours: 0.25, merged: 0.5 })
    expect(readableSplit(0.9, 0.9)).toEqual({ ours: 0.76, merged: 0.12 })
    expect(readableSplit(0, 0)).toEqual({ ours: 0.12, merged: 0.12 })
  })

  it('gives the two grips a track of their own, of no width', () => {
    expect(gridColumns(0.25, 0.5)).toBe('0.2500fr 0 0.5000fr 0 0.2500fr')
    expect(gridColumns(1 / 3, 1 / 3)).toBe('0.3333fr 0 0.3333fr 0 0.3333fr')
  })
})
