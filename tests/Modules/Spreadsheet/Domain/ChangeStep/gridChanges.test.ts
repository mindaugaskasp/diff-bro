import { describe, expect, it } from 'vitest'
import { gridChanges } from '../../../../../src/Modules/Spreadsheet/Domain/ChangeStep/gridChanges'
import type { RowEntry } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'

const SAME: RowEntry = {
  status: 'same',
  left: ['a'],
  right: ['a'],
  leftIndex: 0,
  rightIndex: 0,
  changed: [],
  formulaChanged: []
}

const rowOf = (changes: Partial<RowEntry>): RowEntry => ({ ...SAME, ...changes })

const placesOf = (rows: readonly RowEntry[]): (readonly [number, number | null])[] =>
  gridChanges({ name: 'Sales', rows }).map((change) => [change.row, change.column])

describe('gridChanges', () => {
  it('lists each changed cell as the sheet is read: row by row, then along the row', () => {
    const rows = [
      SAME,
      rowOf({ status: 'changed', changed: [3, 1] }),
      SAME,
      rowOf({ status: 'changed', changed: [2], formulaChanged: [0] })
    ]
    expect(placesOf(rows)).toEqual([
      [1, 1],
      [1, 3],
      [3, 0],
      [3, 2]
    ])
  })

  it('lists a cell once where both its value and its formula changed', () => {
    const rows = [rowOf({ status: 'changed', changed: [2], formulaChanged: [2, 4] })]
    expect(placesOf(rows)).toEqual([
      [0, 2],
      [0, 4]
    ])
  })

  it('lists a row that came or went once, as a whole row', () => {
    const rows = [rowOf({ status: 'added', changed: [1, 2] }), SAME, rowOf({ status: 'removed' })]
    expect(placesOf(rows)).toEqual([
      [0, null],
      [2, null]
    ])
  })

  it('lists a changed row that names no cell as a whole row', () => {
    expect(placesOf([rowOf({ status: 'changed' })])).toEqual([[0, null]])
  })

  it('keys a change by its sheet, so the same cell of another sheet is another change', () => {
    const rows = [rowOf({ status: 'changed', changed: [1] })]
    const [onSales] = gridChanges({ name: 'Sales', rows })
    const [onCosts] = gridChanges({ name: 'Costs', rows })
    expect(onSales?.key).not.toBe(onCosts?.key)
  })

  it('lists nothing with no sheet on show', () => {
    expect(gridChanges(null)).toEqual([])
  })
})
