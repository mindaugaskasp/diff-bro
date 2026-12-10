import { describe, expect, it } from 'vitest'
import { type Row, type SheetOutcome, diffWorkbooks } from './subject'
import { upTo } from './xlsxParts'

function diffOf(left: readonly Row[], right: readonly Row[]): SheetOutcome {
  const [first] = diffWorkbooks([{ name: 'S', rows: left }], [{ name: 'S', rows: right }])
  if (!first) throw new Error('no sheet in the diff')
  return first
}

const pairs = (left: readonly Row[], right: readonly Row[]): unknown =>
  diffOf(left, right).columns.map((column) => [column.left, column.right])

const names = (left: readonly Row[], right: readonly Row[]): unknown =>
  diffOf(left, right).columns.map((column) => column.name)

const QUARTERS: readonly Row[] = [
  ['Region', 'Q1', 'Q2'],
  ['North', 1, 2]
]

const preamble = (count: number): Row[] => upTo(count).map((index) => [`note ${String(index)}`])

const leftUnder = (count: number): Row[] => [
  ...preamble(count),
  ['Region', 'Q1', 'Q2'],
  ['N', 1, 2]
]

const rightUnder = (count: number): Row[] => [
  ...preamble(count),
  ['Region', 'New', 'Q1', 'Q2'],
  ['N', 9, 1, 2]
]

describe('columns that cannot pair by header', () => {
  it('pair by position when a label is blank or missing', () => {
    const blank = [
      ['A', '', 'C'],
      [1, 2, 3]
    ]
    const missing = [
      ['A', null, 'C'],
      [1, 2, 3]
    ]
    const named = [
      ['A', 'B', 'C'],
      [1, 2, 3]
    ]
    expect(diffOf(blank, named).headerRows).toBeNull()
    expect(diffOf(missing, named).headerRows).toBeNull()
    expect(names(blank, named)).toEqual(['A', 'B', 'C'])
    expect(names(named, blank)).toEqual(['A', 'B', 'C'])
    expect(names(blank, blank)).toEqual(['A', '', 'C'])
  })

  it('pair by position when a label repeats', () => {
    const repeated = [
      ['A', 'A'],
      [1, 2]
    ]
    const named = [
      ['A', 'B'],
      [1, 2]
    ]
    expect(pairs(repeated, named)).toEqual([
      [0, 0],
      [1, 1]
    ])
    expect(diffOf(repeated, named).headerRows).toBeNull()
  })

  it('pair by position when a label repeats further along', () => {
    const repeated = [
      ['A', 'A', 'B'],
      [1, 2, 3]
    ]
    const named = [
      ['A', 'B', 'A2'],
      [1, 2, 3]
    ]
    expect(diffOf(repeated, named).headerRows).toBeNull()
    expect(pairs(repeated, named)).toEqual([
      [0, 0],
      [1, 1],
      [2, 2]
    ])
  })

  it('pair by position when the first row has nothing beneath it', () => {
    expect(pairs([['x', 'y']], [['x', 'z']])).toEqual([
      [0, 0],
      [1, 1]
    ])
    expect(diffOf([['x', 'y']], [['x', 'z']]).headerRows).toBeNull()
  })

  it('pair by position when the headers pair half the columns or fewer', () => {
    const left = [
      ['row-0', 'v0'],
      ['row-1', 'v1']
    ]
    const right = [
      ['row-0', 'w0'],
      ['row-1', 'w1']
    ]
    expect(pairs(left, right)).toEqual([
      [0, 0],
      [1, 1]
    ])
    expect(diffOf(left, right).headerRows).toBeNull()
    expect(diffOf(left, right).stats.changed).toBe(2)
  })

  it('pair by header as soon as more than half the narrower side pairs', () => {
    const left = [
      ['A', 'B', 'C'],
      [1, 2, 3]
    ]
    const right = [
      ['A', 'B', 'D'],
      [1, 2, 3]
    ]
    expect(pairs(left, right)).toEqual([
      [0, 0],
      [1, 1],
      [2, null],
      [null, 2]
    ])
    expect(diffOf(left, right).headerRows).toEqual({ left: 0, right: 0 })
  })

  it('judge that majority against the narrower side, not the wider', () => {
    const narrow = [
      ['A', 'B'],
      [1, 2]
    ]
    const wide = [
      ['X', 'A', 'Y', 'B', 'Z'],
      [0, 1, 0, 2, 0]
    ]
    expect(pairs(narrow, wide)).toEqual([
      [null, 0],
      [0, 1],
      [null, 2],
      [1, 3],
      [null, 4]
    ])
    expect(diffOf(narrow, wide).changes).toBe(0)
  })

  it('mark the surplus columns of the wider side', () => {
    expect(pairs([[1, 2]], [[1, 2, 3]])).toEqual([
      [0, 0],
      [1, 1],
      [null, 2]
    ])
    expect(pairs([[1, 2, 3]], [[1, 2]])).toEqual([
      [0, 0],
      [1, 1],
      [2, null]
    ])
    expect(diffOf([[1, 2]], [[1, 2, 3]])).toMatchObject({ columnsAdded: 1, columnsRemoved: 0 })
    expect(diffOf([[1, 2, 3]], [[1, 2]])).toMatchObject({ columnsAdded: 0, columnsRemoved: 1 })
  })

  it('cope with an empty sheet on either side', () => {
    expect(pairs([], [[1, 2]])).toEqual([
      [null, 0],
      [null, 1]
    ])
    expect(pairs([[1, 2]], [])).toEqual([
      [0, null],
      [1, null]
    ])
    expect(pairs([], [])).toEqual([])
  })

  it('give up on a header that sits below the tenth row', () => {
    expect(diffOf(leftUnder(9), rightUnder(9)).headerRows).toEqual({ left: 9, right: 9 })
    expect(diffOf(leftUnder(10), rightUnder(10)).headerRows).toBeNull()
    expect(pairs(leftUnder(10), rightUnder(10))).toEqual([
      [0, 0],
      [1, 1],
      [2, 2],
      [null, 3]
    ])
  })

  it('stop at 4096 columns', () => {
    const wide: Row = upTo(5000)
    expect(diffOf([wide], [wide]).columns).toHaveLength(4096)
  })
})

describe('columns paired by header', () => {
  it('pair identical headers one for one', () => {
    expect(diffOf(QUARTERS, QUARTERS)).toMatchObject({
      headerRows: { left: 0, right: 0 },
      columnsAdded: 0,
      columnsRemoved: 0,
      columns: [
        { left: 0, right: 0, name: 'Region' },
        { left: 1, right: 1, name: 'Q1' },
        { left: 2, right: 2, name: 'Q2' }
      ]
    })
  })

  it('keep the surviving columns paired across an insert', () => {
    const right = [
      ['Region', 'Q1', 'Forecast', 'Q2'],
      ['North', 1, 9, 2]
    ]
    const diff = diffOf(QUARTERS, right)
    expect(diff.columns).toEqual([
      { left: 0, right: 0, name: 'Region' },
      { left: 1, right: 1, name: 'Q1' },
      { left: null, right: 2, name: 'Forecast' },
      { left: 2, right: 3, name: 'Q2' }
    ])
    expect(diff).toMatchObject({ columnsAdded: 1, columnsRemoved: 0, changes: 0 })
  })

  it('report a dropped column without shifting the rest', () => {
    const right = [
      ['Region', 'Q2'],
      ['North', 2]
    ]
    const diff = diffOf(QUARTERS, right)
    expect(diff.columns).toEqual([
      { left: 0, right: 0, name: 'Region' },
      { left: 1, right: null, name: 'Q1' },
      { left: 2, right: 1, name: 'Q2' }
    ])
    expect(diff).toMatchObject({ columnsAdded: 0, columnsRemoved: 1, changes: 0 })
  })

  it('treat a renamed column as one removed and one added, removed first', () => {
    const right = [
      ['Region', 'Q1', 'Q2 actual'],
      ['North', 1, 2]
    ]
    expect(diffOf(QUARTERS, right).columns).toEqual([
      { left: 0, right: 0, name: 'Region' },
      { left: 1, right: 1, name: 'Q1' },
      { left: 2, right: null, name: 'Q2' },
      { left: null, right: 2, name: 'Q2 actual' }
    ])
  })

  it('keep the left order when two columns swap', () => {
    const left = [
      ['A', 'B', 'C'],
      [1, 2, 3]
    ]
    const right = [
      ['B', 'A', 'C'],
      [2, 1, 3]
    ]
    expect(pairs(left, right)).toEqual([
      [0, null],
      [1, 0],
      [null, 1],
      [2, 2]
    ])
  })

  it('append what only the right side has past the left side’s end', () => {
    const left = [
      ['A', 'B'],
      [1, 2]
    ]
    const right = [
      ['A', 'B', 'C', 'D'],
      [1, 2, 3, 4]
    ]
    expect(pairs(left, right)).toEqual([
      [0, 0],
      [1, 1],
      [null, 2],
      [null, 3]
    ])
    expect(pairs(right, left)).toEqual([
      [0, 0],
      [1, 1],
      [2, null],
      [3, null]
    ])
  })

  it('read labels as text, so a number and its digits are one label', () => {
    const left = [
      [2024, 2025, 'Total'],
      [1, 2, 3]
    ]
    const right = [
      ['2024', 'Extra', '2025', 'Total'],
      [1, 0, 2, 3]
    ]
    expect(diffOf(left, right).columns).toEqual([
      { left: 0, right: 0, name: '2024' },
      { left: null, right: 1, name: 'Extra' },
      { left: 1, right: 2, name: '2025' },
      { left: 2, right: 3, name: 'Total' }
    ])
  })

  it('measure the width from the widest row, so a short header cannot pair', () => {
    const rows = [['A'], [1, 2, 3]]
    expect(diffOf(rows, rows).columns).toEqual([
      { left: 0, right: 0, name: 'A' },
      { left: 1, right: 1, name: '' },
      { left: 2, right: 2, name: '' }
    ])
    expect(diffOf(rows, rows).headerRows).toBeNull()
  })
})

describe('a header below a title row', () => {
  const left: readonly Row[] = [
    ['Trial balance as at 31 Dec 2024'],
    ['Account', 'Debit', 'Credit'],
    ['1001', 500, 0],
    ['1002', 0, 300]
  ]

  it('is found on both sides, and keeps an insert from shifting', () => {
    const right = [
      ['Trial balance as at 31 Dec 2025'],
      ['Account', 'Debit', 'Note', 'Credit'],
      ['1001', 500, '', 0],
      ['1002', 0, '', 300]
    ]
    const diff = diffOf(left, right)
    expect(diff.headerRows).toEqual({ left: 1, right: 1 })
    expect(diff.columns.map((column) => column.name)).toEqual([
      'Account',
      'Debit',
      'Note',
      'Credit'
    ])
    expect(pairs(left, right)).toEqual([
      [0, 0],
      [1, 1],
      [null, 2],
      [2, 3]
    ])
  })

  it('is found when only one side carries the title', () => {
    const right = [
      ['Account', 'Debit', 'Note', 'Credit'],
      ['1001', 500, '', 0],
      ['1002', 0, '', 300]
    ]
    expect(diffOf(left, right).headerRows).toEqual({ left: 1, right: 0 })
    expect(diffOf(right, left).headerRows).toEqual({ left: 0, right: 1 })
  })

  it('is found past blank rows', () => {
    const titled = [['Q3 pack'], [], ['Region', 'Q1', 'Q2'], ['North', 1, 2], ['South', 3, 4]]
    const plain = [
      ['Region', 'New', 'Q1', 'Q2'],
      ['North', 9, 1, 2],
      ['South', 9, 3, 4]
    ]
    expect(diffOf(titled, plain).headerRows).toEqual({ left: 2, right: 0 })
    expect(pairs(titled, plain)).toEqual([
      [0, 0],
      [null, 1],
      [1, 2],
      [2, 3]
    ])
  })

  it('is not taken from the sheet’s last row', () => {
    const tail = [
      ['A', ''],
      ['B', 'C']
    ]
    expect(diffOf(tail, tail).headerRows).toBeNull()
    expect(names(tail, tail)).toEqual(['A', ''])
  })

  it('falls back to position, named from the first row, when one side has none', () => {
    const headless = [
      ['x', 'x', 'x'],
      ['y', 'y', 'y']
    ]
    expect(diffOf(left, headless).headerRows).toBeNull()
    expect(names(left, headless)).toEqual(['Account', 'Debit', 'Credit'])
    expect(names(headless, left)).toEqual(['x', 'x', 'x'])
  })
})

describe('a changed cell under aligned columns', () => {
  it('is reported at the column the grid draws it in', () => {
    const right = [
      ['Region', 'Q1', 'Forecast', 'Q2'],
      ['North', 1, 9, 25]
    ]
    const diff = diffOf(QUARTERS, right)
    expect(diff.stats).toEqual({ changed: 1, added: 0, removed: 0 })
    expect(diff.rows[1]).toMatchObject({
      status: 'changed',
      changed: [3],
      left: ['North', 1, 2],
      right: ['North', 1, 9, 25]
    })
  })

  it('is not reported for a column only one side has', () => {
    const right = [
      ['Region', 'Q1'],
      ['North', 1]
    ]
    expect(diffOf(QUARTERS, right).changes).toBe(0)
    expect(diffOf(QUARTERS, right).rows.map((entry) => entry.status)).toEqual(['same', 'same'])
  })
})
