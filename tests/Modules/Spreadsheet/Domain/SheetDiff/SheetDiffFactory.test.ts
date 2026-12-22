import { describe, expect, it } from 'vitest'
import { diffSheets } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/diffSheets'
import { oneSidedDiff } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/oneSidedDiff'
import type { Sheet } from '../../../../../src/Modules/Spreadsheet/Domain/Sheet/Sheet'
import type { Rows } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'
import { SheetDiffFactory } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiffFactory'
import { totalsOf } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/totalsOf'
import type { CellMetaEntry } from '../../../../../src/Modules/Spreadsheet/Domain/Sheet/CellMetaEntry'
import type { RowEntry } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/RowEntry'

type RowStatusName = RowEntry['status']

const sheet = (name: string, rows: Rows, cells: readonly CellMetaEntry[] = []): Sheet => ({
  name,
  rows,
  cells,
  isHidden: false,
  hiddenRows: []
})

describe('SheetDiffFactory', () => {
  it('pairs the columns, aligns the rows and rolls the changes up', () => {
    const left = sheet('S', [
      ['Region', 'Q1', 'Q2'],
      ['North', 10, 20],
      ['South', 1, 2]
    ])
    const right = sheet('S', [
      ['Region', 'Q1', 'Forecast', 'Q2'],
      ['North', 10, 99, 25]
    ])
    const diff = new SheetDiffFactory({}).diffOfPair(left, right)
    expect(diff).toMatchObject({
      name: 'S',
      present: 'both',
      columnsAdded: 1,
      columnsRemoved: 0,
      headerRows: { left: 0, right: 0 },
      duplicateKeys: 0,
      stats: { changed: 1, added: 0, removed: 1 },
      changes: 2,
      isHidden: false,
      hasFormulas: false
    })
    expect(diff.rows[1]).toEqual({
      status: 'changed',
      left: ['North', 10, 20],
      right: ['North', 10, 99, 25],
      leftIndex: 1,
      rightIndex: 1,
      changed: [3],
      formulaChanged: []
    })
  })

  it('splits a changed row into value changes and formula changes', () => {
    const left = sheet(
      'S',
      [['k', 10, 30]],
      [[0, 2, { formula: 'A1+B1', normalForm: 'RC[-2]+RC[-1]' }]]
    )
    const right = sheet('S', [['k', 11, 30]])
    const [entry] = new SheetDiffFactory({}).diffOfPair(left, right).rows
    expect(entry).toMatchObject({ status: 'changed', changed: [1], formulaChanged: [2] })
  })

  it('pairs rows by the key columns named for the sheet, and by contents otherwise', () => {
    const left = sheet('Ledger', [
      ['Key', 'N'],
      ['A', 1],
      ['B', 2]
    ])
    const right = sheet('Ledger', [
      ['Key', 'N'],
      ['B', 2],
      ['A', 1],
      ['A', 5]
    ])
    const keyed = new SheetDiffFactory({ keyColumns: new Map([['Ledger', [0]]]) })
    expect(keyed.diffOfPair(left, right)).toMatchObject({
      duplicateKeys: 1,
      stats: { changed: 0, added: 1, removed: 0 }
    })
    const other = new SheetDiffFactory({ keyColumns: new Map([['Other', [0]]]) })
    expect(other.diffOfPair(left, right).stats).toEqual(
      new SheetDiffFactory({}).diffOfPair(left, right).stats
    )
  })

  it('holds the tolerance it was built with', () => {
    const left = sheet('S', [['k', 500.004]])
    const right = sheet('S', [['k', 500]])
    expect(new SheetDiffFactory({}).diffOfPair(left, right).changes).toBe(1)
    expect(new SheetDiffFactory({ tolerance: { abs: 0.01 } }).diffOfPair(left, right).changes).toBe(
      0
    )
  })
})

describe('oneSidedDiff', () => {
  it('reports every row of a sheet only one file has', () => {
    const only = sheet('Only', [['x', 1]], [[0, 0, { formula: 'A2' }]])
    expect(oneSidedDiff({ ...only, isHidden: true, hiddenRows: [0] }, 'left')).toMatchObject({
      name: 'Only',
      present: 'left',
      rows: [{ status: 'removed', left: ['x', 1], right: null, formulaChanged: [] }],
      columns: [
        { left: 0, right: null },
        { left: 1, right: null }
      ],
      stats: { changed: 0, added: 0, removed: 1 },
      headerRows: null,
      isHidden: true,
      hasFormulas: true,
      leftHidden: new Set([0]),
      rightHidden: new Set()
    })
    expect(oneSidedDiff(only, 'right')).toMatchObject({
      present: 'right',
      rows: [{ status: 'added', left: null, right: ['x', 1], rightIndex: 0 }],
      columns: [
        { left: null, right: 0 },
        { left: null, right: 1 }
      ],
      changes: 1
    })
  })
})

describe('diffSheets', () => {
  it('lists the left file’s sheets in order, then the ones only the right has', () => {
    const left = [sheet('A', [['1']]), sheet('B', [['2']])]
    const right = [sheet('C', [['3']]), sheet('B', [['2']])]
    expect(diffSheets(left, right).map((diff) => [diff.name, diff.present])).toEqual([
      ['A', 'left'],
      ['B', 'both'],
      ['C', 'right']
    ])
    expect(diffSheets([], [])).toEqual([])
  })
})

describe('totalsOf', () => {
  it('counts each kind of change, and not the rows that are the same', () => {
    const row = (status: RowStatusName): RowEntry => ({
      status,
      left: null,
      right: null,
      leftIndex: null,
      rightIndex: null,
      changed: [],
      formulaChanged: []
    })
    const mixed: RowStatusName[] = ['same', 'changed', 'added', 'added', 'removed']
    expect(totalsOf(mixed.map(row))).toEqual({
      stats: { changed: 1, added: 2, removed: 1 },
      changes: 4
    })
  })
})
