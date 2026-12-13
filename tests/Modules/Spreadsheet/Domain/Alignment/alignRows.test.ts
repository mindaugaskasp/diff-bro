import { describe, expect, it } from 'vitest'
import { alignRows } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/alignRows'
import { editSteps } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/editSteps'
import { oneSidedSteps } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/oneSidedSteps'
import { positionalSteps } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/positionalSteps'
import { rowKeys } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/rowKeys'
import { rowSignature } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/rowSignature'
import type { AlignedRow } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'

const statuses = (entries: readonly AlignedRow<unknown>[]): string[] =>
  entries.map((entry) => entry.status)

describe('editSteps', () => {
  it('matches the longest common run and drops from the left first on a tie', () => {
    expect(editSteps(['a', 'b'], ['b', 'a'])).toEqual([
      { left: 0, right: null },
      { left: 1, right: 0 },
      { left: null, right: 1 }
    ])
    expect(editSteps(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual([
      { left: 0, right: 0 },
      { left: 1, right: null },
      { left: null, right: 1 },
      { left: 2, right: 2 }
    ])
  })

  it('finds the longer of two possible alignments', () => {
    const steps = editSteps(['x', 'a', 'b', 'c'], ['a', 'b', 'c', 'x'])
    expect(steps.filter((step) => step.left !== null && step.right !== null)).toHaveLength(3)
  })

  it('runs out one side after the other ends', () => {
    expect(editSteps(['a'], ['a', 'b', 'c'])).toEqual([
      { left: 0, right: 0 },
      { left: null, right: 1 },
      { left: null, right: 2 }
    ])
    expect(editSteps(['a', 'b'], [])).toEqual(oneSidedSteps('left', 0, 2))
    expect(editSteps([], [])).toEqual([])
  })
})

describe('positionalSteps and oneSidedSteps', () => {
  it('pairs equal entries at equal positions and splits the rest', () => {
    expect(positionalSteps(['a', 'b', 'c'], ['a', 'x'])).toEqual([
      { left: 0, right: 0 },
      { left: 1, right: null },
      { left: null, right: 1 },
      { left: 2, right: null }
    ])
    expect(positionalSteps([], ['a'])).toEqual([{ left: null, right: 0 }])
  })

  it('answers nothing for an empty or backward run', () => {
    expect(oneSidedSteps('right', 2, 2)).toEqual([])
    expect(oneSidedSteps('right', 3, 2)).toEqual([])
    expect(oneSidedSteps('right', 1, 3)).toEqual([
      { left: null, right: 1 },
      { left: null, right: 2 }
    ])
  })
})

describe('rowSignature and rowKeys', () => {
  it('trims trailing blanks only, and tells a number from its digits', () => {
    expect(rowSignature(['a', 1, null, ''])).toBe(rowSignature(['a', 1]))
    expect(rowSignature(['', 'a'])).not.toBe(rowSignature(['a']))
    expect(rowSignature([1])).not.toBe(rowSignature(['1']))
    expect(rowSignature([null, ''])).toBe('[]')
  })

  it('names a row by the text of its key column, tagged or not', () => {
    const rows = [[1, 'a'], [null], [], [{ shown: 'id', behind: '=A1', isExact: false }]]
    expect(rowKeys(rows, 0)).toEqual(['1', '', '', 'id'])
    expect(rowKeys(rows, 1)).toEqual(['a', '', '', ''])
  })
})

describe('alignRows', () => {
  it('anchors on identical rows, so an insert does not cascade', () => {
    const entries = alignRows([['A'], ['B'], ['C']], [['A'], ['X'], ['B'], ['C']])
    expect(statuses(entries)).toEqual(['same', 'added', 'same', 'same'])
    expect(entries[3]).toEqual({
      status: 'same',
      left: ['C'],
      right: ['C'],
      leftIndex: 2,
      rightIndex: 3,
      changed: []
    })
  })

  it('pairs a gap by key, in order of occurrence, and reports what is left over', () => {
    const entries = alignRows(
      [
        ['k', 1],
        ['k', 2],
        ['z', 0]
      ],
      [
        ['k', 10],
        ['q', 5]
      ]
    )
    expect(entries.map((entry) => [entry.status, entry.leftIndex, entry.rightIndex])).toEqual([
      ['changed', 0, 0],
      ['removed', 1, null],
      ['removed', 2, null],
      ['added', null, 1]
    ])
    expect(entries[0]?.changed).toEqual([1])
  })

  it('takes the keys it is given over the key column', () => {
    const rows = { left: [[1, 'x']], right: [[2, 'x']] }
    expect(statuses(alignRows(rows.left, rows.right))).toEqual(['removed', 'added'])
    expect(statuses(alignRows(rows.left, rows.right, { keyColumn: 1 }))).toEqual(['changed'])
    const given = { leftKeys: ['same'], rightKeys: ['same'] }
    expect(statuses(alignRows(rows.left, rows.right, given))).toEqual(['changed'])
  })

  it('counts a pair the tolerance forgives as the same', () => {
    const entries = alignRows([['k', 500.004]], [['k', 500]], { tolerance: { abs: 0.01 } })
    expect(entries[0]).toMatchObject({ status: 'same', changed: [] })
  })

  it('aligns by position past the budget', () => {
    const left = [['a'], ['b']]
    const right = [['b'], ['a']]
    expect(statuses(alignRows(left, right, { maxProduct: 4 }))).toEqual([
      'removed',
      'same',
      'added'
    ])
    expect(statuses(alignRows(left, right, { maxProduct: 3 }))).toEqual(['same', 'same'])
  })
})
