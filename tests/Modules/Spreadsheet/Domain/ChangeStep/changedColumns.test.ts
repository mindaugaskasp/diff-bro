import { describe, expect, it } from 'vitest'
import { changedColumns } from '../../../../../src/Modules/Spreadsheet/Domain/ChangeStep/changedColumns'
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

describe('changedColumns', () => {
  it('gives a changed row its cells in order, each once', () => {
    const entry: RowEntry = { ...SAME, status: 'changed', changed: [3, 1], formulaChanged: [1] }
    expect(changedColumns(entry)).toEqual([1, 3])
  })

  it('gives one whole-row place to a row that came, went, or changed in no cell', () => {
    expect(changedColumns({ ...SAME, status: 'added', changed: [1] })).toEqual([null])
    expect(changedColumns({ ...SAME, status: 'changed' })).toEqual([null])
    expect(changedColumns(SAME)).toEqual([])
  })
})
