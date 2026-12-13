import { describe, expect, it } from 'vitest'
import { compositeKeys } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/compositeKeys'
import {
  type KeyedRows,
  matchRowsByKey
} from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/matchRowsByKey'
import type {
  Rows,
  Tolerance
} from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'
import { TolerancePolicy } from '../../../../../src/Modules/Spreadsheet/Domain/Tolerance/TolerancePolicy'

function byFirstColumn(
  leftRows: Rows,
  rightRows: Rows,
  tolerance: Tolerance | null = null
): KeyedRows {
  const sides = {
    leftRows,
    rightRows,
    leftKeys: compositeKeys(leftRows, [0]),
    rightKeys: compositeKeys(rightRows, [0])
  }
  return matchRowsByKey(sides, new TolerancePolicy(tolerance))
}

const shape = (keyed: KeyedRows): unknown =>
  keyed.rows.map((entry) => [entry.status, entry.leftIndex, entry.rightIndex])

const LEDGER: Rows = [
  ['1001', 500],
  ['1002', 300],
  ['1003', 120]
]

describe('matchRowsByKey', () => {
  it('pairs re-sorted rows, and reports the cell that moved', () => {
    const keyed = byFirstColumn(LEDGER, [
      ['1003', 120],
      ['1002', 999],
      ['1001', 500]
    ])
    expect(shape(keyed)).toEqual([
      ['same', 2, 0],
      ['changed', 1, 1],
      ['same', 0, 2]
    ])
    expect(keyed.rows[1]?.changed).toEqual([1])
    expect(keyed.duplicateKeys).toBe(0)
  })

  it('follows the right side, with a removed row just before the next surviving left row', () => {
    const keyed = byFirstColumn([['A'], ['B'], ['C'], ['D']], [['D'], ['B'], ['A'], ['Z']])
    expect(shape(keyed)).toEqual([
      ['removed', 2, null],
      ['same', 3, 0],
      ['same', 1, 1],
      ['same', 0, 2],
      ['added', null, 3]
    ])
  })

  it('removes what is left of the left side at the end', () => {
    expect(shape(byFirstColumn(LEDGER, [['1001', 500]]))).toEqual([
      ['same', 0, 0],
      ['removed', 1, null],
      ['removed', 2, null]
    ])
    expect(shape(byFirstColumn(LEDGER, []))).toHaveLength(3)
    expect(shape(byFirstColumn([], LEDGER))).toEqual([
      ['added', null, 0],
      ['added', null, 1],
      ['added', null, 2]
    ])
  })

  it('pairs a repeated key in order of occurrence, and counts each such key once', () => {
    const keyed = byFirstColumn(
      [
        ['X', 1],
        ['X', 2],
        ['Y', 3],
        ['Y', 3]
      ],
      [
        ['X', 1],
        ['Y', 3],
        ['X', 2],
        ['X', 9]
      ]
    )
    expect(shape(keyed)).toEqual([
      ['same', 0, 0],
      ['same', 2, 1],
      ['same', 1, 2],
      ['added', null, 3],
      ['removed', 3, null]
    ])
    expect(keyed.duplicateKeys).toBe(2)
  })

  it('applies the tolerance to a pair it matched', () => {
    const near: Rows = [['1001', 500.004]]
    expect(shape(byFirstColumn([['1001', 500]], near))).toEqual([['changed', 0, 0]])
    expect(shape(byFirstColumn([['1001', 500]], near, { abs: 0.01 }))).toEqual([['same', 0, 0]])
  })
})

describe('compositeKeys', () => {
  it('trims, does not fold case, and reads a missing cell as blank', () => {
    expect(compositeKeys([['1001 '], [' 1001']], [0])).toEqual(['1001', '1001'])
    expect(compositeKeys([['ACC-1'], ['acc-1']], [0])).toEqual(['ACC-1', 'acc-1'])
    expect(compositeKeys([[null], []], [0])).toEqual(['', ''])
    expect(compositeKeys([[1001, true]], [0, 1])).toEqual(['1001\u0000true'])
  })

  it('cannot run two key tuples together into one', () => {
    const [split] = compositeKeys([['a', 'b']], [0, 1])
    const [joined] = compositeKeys([['ab', '']], [0, 1])
    expect(split).not.toBe(joined)
  })
})
