import { describe, expect, it } from 'vitest'
import { changeRegister } from '../../../../../src/Modules/Spreadsheet/Domain/ChangeRegister/changeRegister'
import type { SheetDiff } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'
import { diffWorkbooks } from '../../../../../src/Modules/Spreadsheet/Renderer/diffWorkbooks'
import type { RowEntry } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/RowEntry'

type Cell = string | number

const sheetOf = (rows: Cell[][]): { name: string; rows: Cell[][] } => ({ name: 'S', rows })

// A sheet whose right side gained a column, with its second row replaced.
function sheetWith(entry: (row: RowEntry) => RowEntry): SheetDiff[] {
  const [sheet] = diffWorkbooks(
    [sheetOf([['Name'], ['x']])],
    [
      sheetOf([
        ['Name', 'N'],
        ['x', 1]
      ])
    ]
  )
  if (!sheet) throw new Error('no sheet compared')
  return [{ ...sheet, rows: sheet.rows.map((row, place) => (place === 1 ? entry(row) : row)) }]
}

const bodyOf = (sheets: SheetDiff[]): string[][] =>
  changeRegister(sheets).filter((line) => line[3] === 'Value')

describe('a changed cell where one side has no such cell', () => {
  it('is located on the right where the left has no such column, with nothing before', () => {
    const sheets = sheetWith((row) => ({ ...row, status: 'changed', changed: [1] }))
    expect(bodyOf(sheets)).toEqual([['S', 'B2', 'N', 'Value', '', '1']])
  })

  it('is located on the right where the left has no such row', () => {
    const sheets = sheetWith((row) => ({
      ...row,
      status: 'changed',
      changed: [0],
      left: null,
      leftIndex: null
    }))
    expect(bodyOf(sheets)).toEqual([['S', 'A2', 'Name', 'Value', '', 'x']])
  })

  it('has no place at all where neither side has the row', () => {
    const sheets = sheetWith((row) => ({
      ...row,
      status: 'changed',
      changed: [0],
      leftIndex: null,
      rightIndex: null
    }))
    expect(bodyOf(sheets)).toEqual([['S', '', 'Name', 'Value', '', '']])
  })

  it('skips a change that names a column the sheet does not have', () => {
    expect(bodyOf(sheetWith((row) => ({ ...row, status: 'changed', changed: [9] })))).toEqual([])
  })
})
