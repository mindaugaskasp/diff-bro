import { describe, expect, it } from 'vitest'
import {
  type DiffChoices,
  type Row,
  type RowEntry,
  type SheetOutcome,
  type WireSheet,
  alignRows,
  diffWorkbooks
} from './subject'
import { upTo } from './xlsxParts'

const statuses = (entries: readonly RowEntry[]): string[] => entries.map((entry) => entry.status)

const sheetOf = (rows: readonly Row[], extras: object = {}): WireSheet => ({
  name: 'Ledger',
  rows,
  ...extras
})

function diffOf(left: WireSheet, right: WireSheet, choices: DiffChoices = {}): SheetOutcome {
  const [first] = diffWorkbooks([left], [right], choices)
  if (!first) throw new Error('no sheet in the diff')
  return first
}

const keyedBy = (columns: readonly number[]): DiffChoices => ({
  keyColumns: new Map([['Ledger', columns]])
})

const changedUnder = (a: Row, b: Row, tolerance?: DiffChoices['tolerance']): number =>
  diffOf(
    sheetOf([['k', ...a]]),
    sheetOf([['k', ...b]]),
    tolerance === undefined ? {} : { tolerance }
  ).changes

const numberedRows = (count: number): Row[] => upTo(count).map((index) => [`row ${String(index)}`])

const datedSheet = (serial: number, extras: object = { d: '2025-08-01', dt: true }): WireSheet =>
  sheetOf(
    [
      ['Invoice', 'Due'],
      ['INV-1', serial]
    ],
    { cells: [[1, 1, extras]] }
  )

const percentSheet = (cell: number): WireSheet => datedSheet(cell, { d: 'shown' })

const swappedRows = (count: number): Row[] => {
  const [first = [], second = [], ...rest] = numberedRows(count)
  return [second, first, ...rest]
}

describe('aligning rows by their contents', () => {
  it('answers nothing for nothing', () => {
    expect(alignRows([], [])).toEqual([])
  })

  it('reports every row of a one-sided comparison', () => {
    expect(alignRows([['a']], [])).toEqual([
      { status: 'removed', left: ['a'], right: null, leftIndex: 0, rightIndex: null, changed: [] }
    ])
    expect(alignRows([], [['a']])).toEqual([
      { status: 'added', left: null, right: ['a'], leftIndex: null, rightIndex: 0, changed: [] }
    ])
  })

  it('marks identical rows as the same', () => {
    const rows = [
      ['a', 1],
      ['b', 2]
    ]
    expect(alignRows(rows, rows)).toEqual([
      { status: 'same', left: ['a', 1], right: ['a', 1], leftIndex: 0, rightIndex: 0, changed: [] },
      { status: 'same', left: ['b', 2], right: ['b', 2], leftIndex: 1, rightIndex: 1, changed: [] }
    ])
  })

  it('finds the changed cell of a row whose first column still names it', () => {
    expect(alignRows([['id', 1, 2]], [['id', 1, 9]])).toEqual([
      {
        status: 'changed',
        left: ['id', 1, 2],
        right: ['id', 1, 9],
        leftIndex: 0,
        rightIndex: 0,
        changed: [2]
      }
    ])
  })

  it('reports a row that grew or shrank at the columns that differ', () => {
    const [grown] = alignRows([['id', 1]], [['id', 1, 7, 8]])
    expect(grown?.changed).toEqual([2, 3])
    const [shrunk] = alignRows([['id', 1, 7]], [['id']])
    expect(shrunk?.changed).toEqual([1, 2])
  })

  it('does not cascade the rows below an inserted row', () => {
    const entries = alignRows([['A'], ['B'], ['C']], [['A'], ['X'], ['B'], ['C']])
    expect(statuses(entries)).toEqual(['same', 'added', 'same', 'same'])
    expect(entries[1]).toMatchObject({ right: ['X'], rightIndex: 1, leftIndex: null })
    expect(entries[3]).toMatchObject({ leftIndex: 2, rightIndex: 3 })
  })

  it('reports a deleted row as removed, not as changes down the sheet', () => {
    const entries = alignRows([['A'], ['B'], ['C']], [['A'], ['C']])
    expect(statuses(entries)).toEqual(['same', 'removed', 'same'])
    expect(entries[1]).toMatchObject({ left: ['B'], leftIndex: 1, rightIndex: null })
  })

  it('separates a real add and remove from a change under the same key', () => {
    const left = [
      ['Region', 'Q1', 'Q2'],
      ['North', 100, 120],
      ['South', 90, 95],
      ['East', 70, 80],
      ['West', 50, 60],
      ['Total', 310, 355]
    ]
    const right = [
      ['Region', 'Q1', 'Q2'],
      ['North', 100, 150],
      ['South', 90, 95],
      ['East', 70, 80],
      ['Central', 40, 55],
      ['Total', 310, 355]
    ]
    const entries = alignRows(left, right)
    expect(statuses(entries)).toEqual([
      'same',
      'changed',
      'same',
      'same',
      'removed',
      'added',
      'same'
    ])
    expect(entries[1]?.changed).toEqual([2])
    expect(entries[4]?.left).toEqual(['West', 50, 60])
    expect(entries[5]?.right).toEqual(['Central', 40, 55])
  })

  it('lists a gap’s removed rows before its added ones', () => {
    const entries = alignRows([['a'], ['b'], ['z']], [['c'], ['d'], ['z']])
    expect(statuses(entries)).toEqual(['removed', 'removed', 'added', 'added', 'same'])
    expect(entries.map((entry) => entry.leftIndex ?? entry.rightIndex)).toEqual([0, 1, 0, 1, 2])
  })

  it('pairs repeated keys inside a gap in the order they occur', () => {
    const left = [
      ['k', 1],
      ['k', 2],
      ['k', 3]
    ]
    const right = [
      ['k', 10],
      ['k', 20]
    ]
    const entries = alignRows(left, right)
    expect(statuses(entries)).toEqual(['changed', 'changed', 'removed'])
    expect(entries.map((entry) => [entry.leftIndex, entry.rightIndex])).toEqual([
      [0, 0],
      [1, 1],
      [2, null]
    ])
  })

  it('prefers removing to adding when either would align as much', () => {
    const entries = alignRows([['a'], ['b']], [['b'], ['a']])
    expect(statuses(entries)).toEqual(['removed', 'same', 'added'])
    expect(entries.map((entry) => entry.left?.[0] ?? entry.right?.[0])).toEqual(['a', 'b', 'a'])
  })

  it('reads trailing blanks and nulls as absent, and a blank as a null', () => {
    expect(statuses(alignRows([['a', 1]], [['a', 1, null, '']]))).toEqual(['same'])
    expect(statuses(alignRows([['a', null, 1]], [['a', '', 1]]))).toEqual(['same'])
    expect(statuses(alignRows([[]], [[null, '']]))).toEqual(['same'])
  })

  it('reads a cell past the end of the shorter row as a blank', () => {
    const [entry] = alignRows([['id', 1, 5]], [['id', 2, 5, '', null]])
    expect(entry).toMatchObject({ status: 'changed', changed: [1] })
  })

  it('does not read a leading blank as absent', () => {
    const [entry] = alignRows([['', 'a']], [['a']])
    expect(entry).toMatchObject({ status: 'removed' })
  })

  it('tells a number from the same digits as text', () => {
    const [entry] = alignRows([['id', 1]], [['id', '1']])
    expect(entry).toMatchObject({ status: 'changed', changed: [1] })
    expect(alignRows([[true]], [['true']])[0]).toMatchObject({ status: 'changed', changed: [0] })
  })

  it('pairs a gap’s rows on another column when told which names the row', () => {
    const left = [[1, 'north', 5]]
    const right = [[2, 'north', 6]]
    expect(statuses(alignRows(left, right))).toEqual(['removed', 'added'])
    const [entry] = alignRows(left, right, { keyColumn: 1 })
    expect(entry).toMatchObject({ status: 'changed', changed: [0, 2] })
  })

  it('reads a missing key cell as a blank key', () => {
    const [entry] = alignRows([[null, 1]], [['', 2]])
    expect(entry).toMatchObject({ status: 'changed', changed: [1] })
  })

  it('names a key by its text, so 1 and "1" are one key', () => {
    const [entry] = alignRows([[1, 'a']], [['1', 'b']])
    expect(entry).toMatchObject({ status: 'changed', changed: [0, 1] })
  })
})

describe('aligning rows past the size budget', () => {
  const left = [['A'], ['B'], ['C']]
  const right = [['X'], ['A'], ['B'], ['C']]

  it('aligns by position instead, and pairs the whole gap by key', () => {
    const entries = alignRows(left, right, { maxProduct: 11 })
    expect(entries.map((entry) => [entry.status, entry.leftIndex, entry.rightIndex])).toEqual([
      ['same', 0, 1],
      ['same', 1, 2],
      ['same', 2, 3],
      ['added', null, 0]
    ])
  })

  it('still aligns by contents at exactly the budget', () => {
    expect(statuses(alignRows(left, right, { maxProduct: 12 }))).toEqual([
      'added',
      'same',
      'same',
      'same'
    ])
  })

  it('keeps equal rows at equal positions as the same', () => {
    const entries = alignRows(
      [
        ['a', 1],
        ['b', 2],
        ['c', 3]
      ],
      [
        ['a', 1],
        ['b', 9]
      ],
      { maxProduct: 0 }
    )
    expect(statuses(entries)).toEqual(['same', 'changed', 'removed'])
    expect(entries[1]?.changed).toEqual([1])
    expect(entries[2]).toMatchObject({ leftIndex: 2, left: ['c', 3] })
  })

  it('adds the rows the longer right side has left over', () => {
    const entries = alignRows([['a']], [['a'], ['b'], ['c']], { maxProduct: 0 })
    expect(statuses(entries)).toEqual(['same', 'added', 'added'])
    expect(entries[2]).toMatchObject({ rightIndex: 2, right: ['c'] })
  })

  it('aligns by contents up to four million row pairs', () => {
    const entries = alignRows(numberedRows(2000), swappedRows(2000))
    expect(statuses(entries.slice(0, 4))).toEqual(['removed', 'same', 'added', 'same'])
    expect(entries).toHaveLength(2001)
  })

  it('aligns by position past four million row pairs', () => {
    const entries = alignRows(numberedRows(2001), swappedRows(2001))
    expect(entries).toHaveLength(2001)
    expect(statuses(entries).every((status) => status === 'same')).toBe(true)
  })
})

describe('a materiality tolerance', () => {
  it('forgives nothing when there is none', () => {
    expect(changedUnder([500], [500.004], null)).toBe(1)
    expect(changedUnder([500], [500.004])).toBe(1)
    expect(changedUnder([500], [500.004], {})).toBe(1)
  })

  it('forgives a difference at or under the absolute floor', () => {
    expect(changedUnder([500], [500.01], { abs: 0.01 })).toBe(0)
    expect(changedUnder([500], [500.02], { abs: 0.01 })).toBe(1)
    expect(changedUnder([2], [3], { abs: 1 })).toBe(0)
    expect(changedUnder([2], [3], { abs: 0 })).toBe(1)
  })

  it('forgives a difference at or under the relative threshold', () => {
    expect(changedUnder([1000], [1005], { pct: 1 })).toBe(0)
    expect(changedUnder([1000], [1050], { pct: 1 })).toBe(1)
    expect(changedUnder([100], [99], { pct: 1 })).toBe(0)
    expect(changedUnder([99], [100], { pct: 1 })).toBe(0)
    expect(changedUnder([100], [98.9], { pct: 1 })).toBe(1)
    expect(changedUnder([-100], [-99], { pct: 1 })).toBe(0)
    expect(changedUnder([1], [2], { pct: 0 })).toBe(1)
  })

  it('applies whichever of the two forgives', () => {
    expect(changedUnder([1000], [1005], { abs: 0.01, pct: 1 })).toBe(0)
    expect(changedUnder([1], [1.5], { abs: 1, pct: 1 })).toBe(0)
    expect(changedUnder([1000], [1050], { abs: 0.01, pct: 1 })).toBe(1)
  })

  it('never forgives a sign change', () => {
    expect(changedUnder([5], [-5], { pct: 1000 })).toBe(1)
    expect(changedUnder([-1], [1], { abs: 100 })).toBe(1)
  })

  it('compares a figure against zero by the absolute floor only', () => {
    expect(changedUnder([0], [0.005], { abs: 0.01 })).toBe(0)
    expect(changedUnder([0], [-0.005], { abs: 0.01 })).toBe(0)
    expect(changedUnder([0], [0.005], { pct: 50 })).toBe(1)
  })

  it('leaves anything that is not two finite numbers alone', () => {
    expect(changedUnder(['500'], [500], { abs: 1 })).toBe(1)
    expect(changedUnder(['a'], ['b'], { abs: 1, pct: 100 })).toBe(1)
    expect(changedUnder([true], [1], { abs: 1 })).toBe(1)
    expect(changedUnder([null], [0.001], { abs: 1 })).toBe(1)
  })

  it('counts a row whose every difference is forgiven as the same', () => {
    const diff = diffOf(sheetOf([['Costs', 500.004, 'x']]), sheetOf([['Costs', 500, 'x']]), {
      tolerance: { abs: 0.01 }
    })
    expect(diff.rows[0]).toMatchObject({ status: 'same', changed: [], formulaChanged: [] })
    expect(diff.stats).toEqual({ changed: 0, added: 0, removed: 0 })
  })

  it('still reports the cells it does not forgive', () => {
    const diff = diffOf(sheetOf([['Costs', 500.004, 10]]), sheetOf([['Costs', 500, 20]]), {
      tolerance: { abs: 0.01 }
    })
    expect(diff.rows[0]).toMatchObject({ status: 'changed', changed: [2] })
  })

  it('never reaches a date, however generous', () => {
    const diff = diffOf(datedSheet(45_870), datedSheet(46_100), { tolerance: { pct: 1 } })
    expect(diff.rows[1]).toMatchObject({ status: 'changed', changed: [1], formulaChanged: [] })
    expect(
      diffOf(datedSheet(45_870), datedSheet(45_870.004), { tolerance: { abs: 0.01 } }).changes
    ).toBe(1)
    expect(diffOf(datedSheet(45_870), datedSheet(45_870), { tolerance: { pct: 1 } }).changes).toBe(
      0
    )
  })

  it('never reaches a date that only one side formats as one', () => {
    const plain = sheetOf([
      ['Invoice', 'Due'],
      ['INV-1', 46_100]
    ])
    const tolerance = { pct: 1 }
    expect(diffOf(datedSheet(45_870), plain, { tolerance }).rows[1]?.changed).toEqual([1])
    expect(diffOf(plain, datedSheet(45_870), { tolerance }).rows[1]?.changed).toEqual([1])
  })

  it('reaches a formatted number that is not a date', () => {
    expect(diffOf(percentSheet(1000), percentSheet(1005), { tolerance: { pct: 1 } }).changes).toBe(
      0
    )
  })
})

describe('pairing rows by key columns', () => {
  const left = sheetOf([
    ['Account', 'Cost centre', 'Amount'],
    ['1001', 'EMEA', 500],
    ['1002', 'EMEA', 300],
    ['1002', 'APAC', 120],
    ['1003', 'APAC', 80]
  ])
  const right = sheetOf([
    ['Account', 'Cost centre', 'Amount'],
    ['1002', 'APAC', 120],
    ['1003', 'APAC', 999],
    ['1001', 'EMEA', 500]
  ])

  it('is not done unless a key is named for that sheet, as a Map', () => {
    const auto = diffOf(left, right)
    expect(auto.changes).toBeGreaterThan(2)
    expect(diffOf(left, right, { keyColumns: new Map([['Other', [0, 1]]]) }).stats).toEqual(
      auto.stats
    )
    expect(diffOf(left, right, { keyColumns: { Ledger: [0, 1] } }).stats).toEqual(auto.stats)
    expect(diffOf(left, right, keyedBy([])).stats).toEqual(auto.stats)
    expect(auto.duplicateKeys).toBe(0)
  })

  it('pairs a re-sorted export row for row', () => {
    const diff = diffOf(left, right, keyedBy([0, 1]))
    expect(diff.stats).toEqual({ changed: 1, added: 0, removed: 1 })
    expect(diff.duplicateKeys).toBe(0)
    expect(diff.rows.map((entry) => [entry.status, entry.leftIndex, entry.rightIndex])).toEqual([
      ['same', 0, 0],
      ['removed', 2, null],
      ['same', 3, 1],
      ['changed', 4, 2],
      ['same', 1, 3]
    ])
    expect(diff.rows[3]).toMatchObject({ changed: [2], formulaChanged: [] })
  })

  it('follows the right file’s order and keeps a removed row beside its neighbours', () => {
    const before = sheetOf([
      ['Key', 'N'],
      ['A', 1],
      ['B', 2],
      ['C', 3],
      ['D', 4]
    ])
    const after = sheetOf([
      ['Key', 'N'],
      ['D', 4],
      ['B', 2],
      ['A', 1]
    ])
    const diff = diffOf(before, after, keyedBy([0]))
    expect(diff.rows.map((entry) => (entry.left ?? entry.right)?.[0])).toEqual([
      'Key',
      'C',
      'D',
      'B',
      'A'
    ])
    expect(statuses(diff.rows)).toEqual(['same', 'removed', 'same', 'same', 'same'])
  })

  it('emits a removed row just before the surviving left row that followed it', () => {
    const before = sheetOf([
      ['Key', 'N'],
      ['A', 1],
      ['B', 2],
      ['C', 3]
    ])
    const after = sheetOf([
      ['Key', 'N'],
      ['C', 3],
      ['A', 1],
      ['Z', 9]
    ])
    const diff = diffOf(before, after, keyedBy([0]))
    expect(diff.rows.map((entry) => [entry.status, (entry.left ?? entry.right)?.[0]])).toEqual([
      ['same', 'Key'],
      ['removed', 'B'],
      ['same', 'C'],
      ['same', 'A'],
      ['added', 'Z']
    ])
  })

  it('pairs duplicate keys in the order they occur, and counts the ambiguous keys', () => {
    const twice = sheetOf([
      ['Key', 'N'],
      ['X', 1],
      ['X', 2],
      ['Y', 3]
    ])
    const once = sheetOf([
      ['Key', 'N'],
      ['X', 1],
      ['Y', 3]
    ])
    const diff = diffOf(twice, once, keyedBy([0]))
    expect(diff.duplicateKeys).toBe(1)
    expect(diff.rows.map((entry) => [entry.status, entry.leftIndex, entry.rightIndex])).toEqual([
      ['same', 0, 0],
      ['same', 1, 1],
      ['removed', 2, null],
      ['same', 3, 2]
    ])
    const mirrored = diffOf(once, twice, keyedBy([0]))
    expect(mirrored.duplicateKeys).toBe(1)
    expect(statuses(mirrored.rows)).toEqual(['same', 'same', 'added', 'same'])
  })

  it('counts a key once however often, and on whichever side, it repeats', () => {
    const rows = sheetOf([
      ['Key', 'N'],
      ['X', 1],
      ['X', 1],
      ['X', 1],
      ['Y', 2],
      ['Y', 2]
    ])
    expect(diffOf(rows, rows, keyedBy([0])).duplicateKeys).toBe(2)
    expect(diffOf(left, right, keyedBy([0])).duplicateKeys).toBe(1)
  })

  it('treats a blank key as a key, not a wildcard', () => {
    const before = sheetOf([
      ['Key', 'N'],
      ['', 1],
      ['', 2],
      ['A', 3]
    ])
    const after = sheetOf([
      ['Key', 'N'],
      [null, 1],
      ['A', 3]
    ])
    expect(statuses(diffOf(before, after, keyedBy([0])).rows)).toEqual([
      'same',
      'same',
      'removed',
      'same'
    ])
  })

  it('trims a key, and does not fold its case', () => {
    const spaced = diffOf(
      sheetOf([
        ['Key', 'N'],
        ['1001 ', 1]
      ]),
      sheetOf([
        ['Key', 'N'],
        [' 1001', 1]
      ]),
      keyedBy([0])
    )
    expect(spaced.rows[1]).toMatchObject({ status: 'changed', changed: [0] })
    const cased = diffOf(
      sheetOf([
        ['Key', 'N'],
        ['ACC-1', 1]
      ]),
      sheetOf([
        ['Key', 'N'],
        ['acc-1', 1]
      ]),
      keyedBy([0])
    )
    expect(statuses(cased.rows)).toEqual(['same', 'added', 'removed'])
  })

  it('reads a number and its digits as one key', () => {
    const diff = diffOf(
      sheetOf([
        ['Key', 'N'],
        [1001, 1]
      ]),
      sheetOf([
        ['Key', 'N'],
        ['1001', 1]
      ]),
      keyedBy([0])
    )
    expect(diff.rows[1]).toMatchObject({ status: 'changed', changed: [0] })
  })

  it('cannot run two different key tuples together into one', () => {
    const diff = diffOf(
      sheetOf([
        ['One', 'Two', 'N'],
        ['ab', '', 1]
      ]),
      sheetOf([
        ['One', 'Two', 'N'],
        ['a', 'b', 1]
      ]),
      keyedBy([0, 1])
    )
    expect(statuses(diff.rows)).toEqual(['same', 'added', 'removed'])
  })

  it('drops a key column only one side has, or that does not exist', () => {
    expect(diffOf(left, right, keyedBy([0, 1, 9])).stats).toEqual({
      changed: 1,
      added: 0,
      removed: 1
    })
    const withNote = sheetOf([
      ['Account', 'Note', 'Amount'],
      ['1001', 'x', 500]
    ])
    const without = sheetOf([
      ['Account', 'Amount'],
      ['1001', 900]
    ])
    const diff = diffOf(withNote, without, keyedBy([0, 1]))
    expect(diff.columns.map((column) => column.name)).toEqual(['Account', 'Note', 'Amount'])
    expect(diff.rows[1]).toMatchObject({ status: 'changed', changed: [2] })
  })

  it('falls back to aligning by contents when no named key survives', () => {
    const withNote = sheetOf([
      ['Account', 'Note', 'Amount'],
      ['1001', 'x', 500],
      ['1002', 'y', 600]
    ])
    const without = sheetOf([
      ['Account', 'Amount'],
      ['1002', 600],
      ['1001', 500]
    ])
    expect(diffOf(withNote, without, keyedBy([1])).stats).toEqual(diffOf(withNote, without).stats)
  })

  it('reads the key from each side’s own column', () => {
    const before = sheetOf([
      ['Account', 'Amount'],
      ['1001', 500],
      ['1002', 600]
    ])
    const after = sheetOf([
      ['Extra', 'Account', 'Amount'],
      ['e', '1002', 600],
      ['e', '1001', 501]
    ])
    const diff = diffOf(before, after, keyedBy([1]))
    expect(diff.rows.map((entry) => [entry.status, entry.leftIndex, entry.rightIndex])).toEqual([
      ['same', 0, 0],
      ['same', 2, 1],
      ['changed', 1, 2]
    ])
    expect(diff.rows[2]?.changed).toEqual([2])
  })

  it('applies the tolerance to a pair it matched', () => {
    const exact = sheetOf([
      ['Account', 'Amount'],
      ['1001', 500]
    ])
    const near = sheetOf([
      ['Account', 'Amount'],
      ['1001', 500.004]
    ])
    expect(diffOf(exact, near, keyedBy([0])).stats.changed).toBe(1)
    const forgiving = diffOf(exact, near, { ...keyedBy([0]), tolerance: { abs: 0.01 } })
    expect(forgiving.rows[1]).toMatchObject({ status: 'same', changed: [] })
  })

  it('pairs on the value a reader sees, even where a formula was replaced', () => {
    const formula = sheetOf(
      [
        ['Account', 'Amount'],
        ['1001', 500]
      ],
      { cells: [[1, 0, { f: 'A9', n: 'R[8]C' }]] }
    )
    const literal = sheetOf([
      ['Account', 'Amount'],
      ['1001', 600]
    ])
    expect(diffOf(formula, literal, keyedBy([0])).rows[1]).toMatchObject({
      status: 'changed',
      changed: [1],
      formulaChanged: [0]
    })
    expect(diffOf(formula, literal).rows[1]).toMatchObject({
      status: 'changed',
      changed: [1],
      formulaChanged: [0]
    })
  })
})

describe('aligning a sheet’s rows by contents through its columns', () => {
  it('pairs a gap’s rows on the first paired column', () => {
    const before = sheetOf([
      ['Only left', 'Account', 'Amount'],
      ['x', '1001', 500]
    ])
    const after = sheetOf([
      ['Account', 'Amount'],
      ['1001', 900]
    ])
    const diff = diffOf(before, after)
    expect(diff.rows[1]).toMatchObject({ status: 'changed', changed: [2] })
  })

  it('pairs a gap’s rows on the column it is told names the row', () => {
    const before = sheetOf([
      ['N', 'Account'],
      [1, '1001']
    ])
    const after = sheetOf([
      ['N', 'Account'],
      [2, '1001']
    ])
    expect(statuses(diffOf(before, after).rows)).toEqual(['same', 'removed', 'added'])
    expect(diffOf(before, after, { keyColumn: 1 }).rows[1]).toMatchObject({
      status: 'changed',
      changed: [0]
    })
    expect(statuses(diffOf(before, after, { keyColumn: 7 }).rows)).toEqual([
      'same',
      'removed',
      'added'
    ])
  })

  it('aligns by position past the size budget it is given', () => {
    const before = sheetOf([['a'], ['b']])
    const after = sheetOf([['b'], ['a']])
    expect(diffOf(before, after).stats).toEqual({ changed: 0, added: 1, removed: 1 })
    expect(diffOf(before, after, { maxProduct: 3 }).changes).toBe(0)
    expect(diffOf(before, after, { maxProduct: 4 }).changes).toBe(2)
  })
})
