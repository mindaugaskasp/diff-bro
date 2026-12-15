import { describe, expect, it } from 'vitest'
import {
  type DiffChoices,
  type LooseSheet,
  type Row,
  type SheetOutcome,
  type WireSheet,
  columnName,
  diffWorkbooks,
  shownText
} from './subject'

const sheet = (name: string, rows: readonly Row[], extras: object = {}): WireSheet => ({
  name,
  rows,
  ...extras
})

function only(
  left: readonly LooseSheet[],
  right: readonly LooseSheet[],
  choices: DiffChoices = {}
): SheetOutcome {
  const [first] = diffWorkbooks(left, right, choices)
  if (!first) throw new Error('no sheet in the diff')
  return first
}

const formulaAt = (formula: string, normal: string): object => ({
  cells: [[0, 2, { f: formula, n: normal }]]
})

describe('column letters', () => {
  it('counts in bijective base 26', () => {
    expect([0, 25, 26, 27, 701, 702, 16_383].map(columnName)).toEqual([
      'A',
      'Z',
      'AA',
      'AB',
      'ZZ',
      'AAA',
      'XFD'
    ])
  })
})

describe('pairing sheets', () => {
  it('answers nothing for nothing', () => {
    expect(diffWorkbooks()).toEqual([])
    expect(diffWorkbooks([], [])).toEqual([])
  })

  it('reads a sheet with no rows or extras as empty', () => {
    const bare = { name: 'S' }
    expect(only([bare], [bare])).toMatchObject({
      present: 'both',
      rows: [],
      columns: [],
      changes: 0,
      hasFormulas: false,
      isHidden: false
    })
    expect(only([bare], [])).toMatchObject({ present: 'left', rows: [], columns: [] })
  })

  it('reports a sheet only the left file has, row by row', () => {
    const diff = only([sheet('Only', [['x', 1], ['y']])], [])
    expect(diff).toMatchObject({
      name: 'Only',
      present: 'left',
      stats: { changed: 0, added: 0, removed: 2 },
      changes: 2,
      columnsAdded: 0,
      columnsRemoved: 0,
      headerRows: null,
      duplicateKeys: 0,
      columns: [
        { left: 0, right: null, name: 'x' },
        { left: 1, right: null, name: '1' }
      ]
    })
    expect(diff.rows).toEqual([
      {
        status: 'removed',
        left: ['x', 1],
        right: null,
        leftIndex: 0,
        rightIndex: null,
        changed: [],
        formulaChanged: []
      },
      {
        status: 'removed',
        left: ['y'],
        right: null,
        leftIndex: 1,
        rightIndex: null,
        changed: [],
        formulaChanged: []
      }
    ])
  })

  it('reports a sheet only the right file has, row by row', () => {
    const diff = only([], [sheet('New', [['x'], ['y']])])
    expect(diff).toMatchObject({
      present: 'right',
      stats: { changed: 0, added: 2, removed: 0 },
      changes: 2,
      columns: [{ left: null, right: 0, name: 'x' }]
    })
    expect(diff.rows[1]).toEqual({
      status: 'added',
      left: null,
      right: ['y'],
      leftIndex: null,
      rightIndex: 1,
      changed: [],
      formulaChanged: []
    })
  })

  it('pairs sheets by name and rolls the changes up', () => {
    const left = [
      sheet('Budget', [
        ['a', 1],
        ['b', 2],
        ['c', 3]
      ])
    ]
    const right = [
      sheet('Budget', [
        ['a', 1],
        ['b', 9],
        ['d', 4]
      ])
    ]
    expect(only(left, right)).toMatchObject({
      name: 'Budget',
      present: 'both',
      stats: { changed: 1, added: 1, removed: 1 },
      changes: 3,
      columnsAdded: 0,
      columnsRemoved: 0,
      duplicateKeys: 0
    })
  })

  it('lists the left file’s sheets first, then the ones only the right has', () => {
    const left = [sheet('A', [['1']]), sheet('B', [['2']])]
    const right = [sheet('C', [['3']]), sheet('B', [['2']])]
    expect(diffWorkbooks(left, right).map((diff) => [diff.name, diff.present])).toEqual([
      ['A', 'left'],
      ['B', 'both'],
      ['C', 'right']
    ])
  })

  it('pairs a sheet whose name is a prototype key like any other', () => {
    const left = [sheet('__proto__', [['a']])]
    expect(only(left, left)).toMatchObject({ name: '__proto__', present: 'both', changes: 0 })
    expect(only(left, []).present).toBe('left')
  })
})

describe('sheet state', () => {
  it('calls the sheet hidden when either side hides it', () => {
    const shown = sheet('S', [['a']])
    const hidden = sheet('S', [['a']], { hidden: true })
    expect(only([hidden], [shown]).isHidden).toBe(true)
    expect(only([shown], [hidden]).isHidden).toBe(true)
    expect(only([shown], [shown]).isHidden).toBe(false)
    expect(only([hidden], []).isHidden).toBe(true)
    expect(only([], [hidden]).isHidden).toBe(true)
    expect(only([], [shown]).isHidden).toBe(false)
  })

  it('keeps each side’s hidden rows apart', () => {
    const left = sheet('S', [['a'], ['b']], { hiddenRows: [1] })
    const right = sheet('S', [['a'], ['b']], { hiddenRows: [0] })
    const diff = only([left], [right])
    expect([...diff.leftHidden]).toEqual([1])
    expect([...diff.rightHidden]).toEqual([0])
    expect([...only([left], []).leftHidden]).toEqual([1])
    expect([...only([left], []).rightHidden]).toEqual([])
    expect([...only([], [right]).rightHidden]).toEqual([0])
    expect([...only([], [right]).leftHidden]).toEqual([])
  })

  it('says whether either side holds a formula', () => {
    const plain = sheet('S', [[1]], { cells: [[0, 0, { d: '100%' }]] })
    const formula = sheet('S', [[1]], { cells: [[0, 0, { f: '1', n: '1' }]] })
    expect(only([plain], [plain]).hasFormulas).toBe(false)
    expect(only([formula], [plain]).hasFormulas).toBe(true)
    expect(only([plain], [formula]).hasFormulas).toBe(true)
    expect(only([formula], []).hasFormulas).toBe(true)
    expect(only([], [formula]).hasFormulas).toBe(true)
    expect(only([], [plain]).hasFormulas).toBe(false)
  })

  it('finds a formula among cells that hold none', () => {
    const mixed = sheet('S', [[1, 2]], {
      cells: [
        [0, 0, { d: '100%' }],
        [0, 1, { f: '1', n: '1' }]
      ]
    })
    expect(only([mixed], [mixed]).hasFormulas).toBe(true)
  })
})

describe('what stands behind a value', () => {
  it('reports a formula replaced by its own cached value as a formula change', () => {
    const left = sheet('S', [[10, 20, 30]], formulaAt('A1+B1', 'RC[-2]+RC[-1]'))
    const diff = only([left], [sheet('S', [[10, 20, 30]], { cells: [] })])
    expect(diff.stats).toEqual({ changed: 1, added: 0, removed: 0 })
    expect(diff.rows[0]).toMatchObject({ status: 'changed', changed: [], formulaChanged: [2] })
  })

  it('hands back the real values, not the comparison view of them', () => {
    const left = sheet('S', [[10, 20, 30]], formulaAt('A1+B1', 'RC[-2]+RC[-1]'))
    const diff = only([left], [sheet('S', [[10, 20, 31]])])
    expect(diff.rows[0]).toMatchObject({ left: [10, 20, 30], right: [10, 20, 31], changed: [2] })
  })

  it('compares formulas by their R1C1 form, so a shifted one is unchanged', () => {
    const left = sheet('S', [[1], [2]], { cells: [[1, 0, { f: 'A1*2', n: 'R[-1]C*2' }]] })
    const right = sheet('S', [[1], [2]], { cells: [[1, 0, { f: 'A9*2', n: 'R[-1]C*2' }]] })
    expect(only([left], [right]).changes).toBe(0)
  })

  it('falls back to the A1 text when a formula carries no R1C1 form', () => {
    const left = sheet('S', [[1]], { cells: [[0, 0, { f: 'A2' }]] })
    const same = sheet('S', [[1]], { cells: [[0, 0, { f: 'A2' }]] })
    const other = sheet('S', [[1]], { cells: [[0, 0, { f: 'A3' }]] })
    expect(only([left], [same]).changes).toBe(0)
    expect(only([left], [other]).rows[0]).toMatchObject({ changed: [], formulaChanged: [0] })
  })

  it('reports a changed value under a changed formula as a value change', () => {
    const left = sheet('S', [[1, 2]], { cells: [[0, 1, { f: 'A1+1', n: 'RC[-1]+1' }]] })
    const right = sheet('S', [[1, 5]], { cells: [[0, 1, { f: 'A1+4', n: 'RC[-1]+4' }]] })
    expect(only([left], [right]).rows[0]).toMatchObject({ changed: [1], formulaChanged: [] })
  })

  it('tells an error cell from text that reads the same', () => {
    const left = sheet('S', [['#REF!']], { cells: [[0, 0, { e: true }]] })
    const right = sheet('S', [['#REF!']], { cells: [] })
    expect(only([left], [right]).rows[0]).toMatchObject({ changed: [], formulaChanged: [0] })
    expect(only([left], [left]).changes).toBe(0)
  })

  it('ranks an error above the formula that produced it', () => {
    const failing = sheet('S', [['#N/A']], { cells: [[0, 0, { f: 'A2', n: 'R[1]C', e: true }]] })
    const other = sheet('S', [['#N/A']], { cells: [[0, 0, { f: 'A3', n: 'R[2]C', e: true }]] })
    expect(only([failing], [other]).changes).toBe(0)
  })

  it('forgives a formula’s result under a tolerance, never the formula changing', () => {
    const left = sheet('S', [['k', 500.004]], { cells: [[0, 1, { f: 'SUM(A)', n: 'SUM(A)' }]] })
    const near = sheet('S', [['k', 500]], { cells: [[0, 1, { f: 'SUM(A)', n: 'SUM(A)' }]] })
    const rewritten = sheet('S', [['k', 500]], { cells: [[0, 1, { f: 'SUM(B)', n: 'SUM(B)' }]] })
    const tolerance = { abs: 0.01 }
    expect(only([left], [near], { tolerance }).changes).toBe(0)
    expect(only([left], [near]).rows[0]).toMatchObject({ changed: [1], formulaChanged: [] })
    expect(only([left], [rewritten], { tolerance }).rows[0]).toMatchObject({
      status: 'changed',
      changed: [],
      formulaChanged: [1]
    })
  })

  it('ignores a number format that is not a date when comparing', () => {
    const left = sheet('S', [[0.125]], { cells: [[0, 0, { d: '12.50%' }]] })
    expect(only([left], [sheet('S', [[0.125]])]).changes).toBe(0)
  })
})

describe('what a cell shows', () => {
  const left = sheet(
    'S',
    [
      [1, 2, 3],
      ['a', 45_870, '#REF!'],
      [true, false, null]
    ],
    {
      cells: [
        [0, 2, { f: 'A1+B1', n: 'RC[-2]+RC[-1]' }],
        [1, 1, { d: '2025-08-01', dt: true }],
        [1, 2, { e: true }]
      ]
    }
  )
  const right = sheet('S', [[1, 2, 4]], { cells: [[0, 0, { d: 'one' }]] })
  const diff = only([left], [right])
  const leftText = (row: number, column: number, showing?: 'formulas'): string =>
    shownText(diff, 'left', showing ? { row, column, showing } : { row, column })

  it('shows the number format’s text over the raw value', () => {
    expect(leftText(1, 1)).toBe('2025-08-01')
    expect(leftText(1, 1, 'formulas')).toBe('2025-08-01')
  })

  it('shows a formula only on request, and only where there is one', () => {
    expect(leftText(0, 2)).toBe('3')
    expect(leftText(0, 2, 'formulas')).toBe('=A1+B1')
    expect(leftText(0, 0, 'formulas')).toBe('1')
  })

  it('shows blanks, booleans and text the way a spreadsheet does', () => {
    expect([0, 1, 2].map((column) => leftText(2, column))).toEqual(['TRUE', 'FALSE', ''])
    expect(leftText(1, 0)).toBe('a')
    expect(leftText(1, 2)).toBe('#REF!')
    expect(leftText(0, 9)).toBe('')
  })

  it('looks each side up in its own extras', () => {
    expect(shownText(diff, 'right', { row: 0, column: 0 })).toBe('one')
    expect(leftText(0, 0)).toBe('1')
    expect(shownText(diff, 'right', { row: 1, column: 1 })).toBe('')
  })

  it('keeps two cells apart however far down the sheet one of them sits', () => {
    const rows: Row[] = Array.from({ length: 16_385 }, () => ['x', 'y'])
    const deep = sheet('S', rows, {
      cells: [
        [0, 1, { d: 'near' }],
        [16_384, 0, { d: 'far' }]
      ]
    })
    const alone = only([deep], [])
    expect(shownText(alone, 'left', { row: 0, column: 1 })).toBe('near')
    expect(shownText(alone, 'left', { row: 16_384, column: 0 })).toBe('far')
    expect(shownText(alone, 'left', { row: 1, column: 0 })).toBe('x')
  })

  it('finds the extras of a sheet only one side has', () => {
    const alone = only([left], [])
    expect(shownText(alone, 'left', { row: 0, column: 2, showing: 'formulas' })).toBe('=A1+B1')
    expect(shownText(alone, 'right', { row: 0, column: 2, showing: 'formulas' })).toBe('')
  })
})
