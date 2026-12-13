import { describe, expect, it } from 'vitest'
import { headerPairing } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/headerPairing'
import { pairedColumns } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/pairedColumns'
import type { Rows } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'

const pairs = (left: Rows, right: Rows): unknown =>
  headerPairing(left, right).columns.map((column) => [column.left, column.right])

const QUARTERS: Rows = [
  ['Region', 'Q1', 'Q2'],
  ['North', 1, 2]
]

const rowsUnder = (count: number): Rows => [
  ...Array.from({ length: count }, () => ['note']),
  ['Region', 'Q1', 'Q2'],
  ['N', 1, 2]
]

describe('headerPairing', () => {
  it('pairs by header across an inserted column, and names the header rows', () => {
    const right: Rows = [['Pack'], ['Region', 'Q1', 'Forecast', 'Q2'], ['North', 1, 9, 2]]
    expect(headerPairing(QUARTERS, right)).toEqual({
      columns: [
        { left: 0, right: 0, name: 'Region' },
        { left: 1, right: 1, name: 'Q1' },
        { left: null, right: 2, name: 'Forecast' },
        { left: 2, right: 3, name: 'Q2' }
      ],
      headerRows: { left: 0, right: 1 }
    })
  })

  it('falls back to position for a blank, repeated or unsupported header', () => {
    const fallback = { headerRows: null }
    expect(
      headerPairing(
        [
          ['A', ''],
          [1, 2]
        ],
        QUARTERS
      )
    ).toMatchObject(fallback)
    expect(
      headerPairing(
        [
          ['A', 'A'],
          [1, 2]
        ],
        QUARTERS
      )
    ).toMatchObject(fallback)
    expect(headerPairing([['Region', 'Q1', 'Q2']], QUARTERS)).toMatchObject(fallback)
    expect(headerPairing([], QUARTERS)).toMatchObject(fallback)
  })

  it('falls back when the headers pair half the narrower side or less', () => {
    const left: Rows = [
      ['row-0', 'v0'],
      ['row-1', 'v1']
    ]
    const right: Rows = [
      ['row-0', 'w0'],
      ['row-1', 'w1']
    ]
    expect(headerPairing(left, right)).toEqual({
      columns: [
        { left: 0, right: 0, name: 'row-0' },
        { left: 1, right: 1, name: 'v0' }
      ],
      headerRows: null
    })
  })

  it('names a positional column from whichever side labels it', () => {
    const columns = headerPairing([['', 'B']], [['A', 'x', 'C']]).columns
    expect(columns.map((column) => column.name)).toEqual(['A', 'B', 'C'])
    expect(pairs([[1, 2]], [[1, 2, 3]])).toEqual([
      [0, 0],
      [1, 1],
      [null, 2]
    ])
  })

  it('looks no further than the tenth row, and no wider than 4096 columns', () => {
    expect(headerPairing(rowsUnder(9), rowsUnder(9)).headerRows).toEqual({ left: 9, right: 9 })
    expect(headerPairing(rowsUnder(10), rowsUnder(10)).headerRows).toBeNull()
    const wide = [Array.from({ length: 5000 }, (_cell, index) => index)]
    expect(headerPairing(wide, wide).columns).toHaveLength(4096)
  })
})

describe('pairedColumns', () => {
  it('keeps only the columns both sides have', () => {
    const columns = [
      { left: 0, right: 0, name: 'A' },
      { left: null, right: 1, name: 'B' },
      { left: 1, right: 2, name: 'C' },
      { left: 2, right: null, name: 'D' }
    ]
    expect(pairedColumns(columns).map((column) => column.name)).toEqual(['A', 'C'])
  })
})
