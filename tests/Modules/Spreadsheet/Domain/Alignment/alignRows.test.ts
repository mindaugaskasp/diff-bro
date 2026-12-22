import { describe, expect, it } from 'vitest'
import { alignRows } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/alignRows'
import { editSteps } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/editSteps'
import { oneSidedSteps } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/oneSidedSteps'
import { positionalSteps } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/positionalSteps'
import { alignSides } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/alignSides'
import type { EditStep } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/EditStep'
import { rowKey } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/rowKey'
import { rowSignature } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/rowSignature'
import type { SideRow } from '../../../../../src/Modules/Spreadsheet/Domain/Alignment/SideRow'
import type { AlignedRow } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/AlignedRow'

const statuses = (entries: readonly AlignedRow<unknown>[]): string[] =>
  entries.map((entry) => entry.status)

interface Placed {
  readonly place: number
  readonly text: string
}

interface IndexStep {
  readonly left: number | null
  readonly right: number | null
}

type Stepper = (
  left: readonly Placed[],
  right: readonly Placed[],
  textOf: (entry: Placed) => string
) => EditStep<Placed>[]

const placedOf = (texts: readonly string[]): Placed[] =>
  texts.map((text, place) => ({ place, text }))

function indexSteps(
  stepper: Stepper,
  left: readonly string[],
  right: readonly string[]
): IndexStep[] {
  return stepper(placedOf(left), placedOf(right), (entry) => entry.text).map((step) => ({
    left: step.left?.place ?? null,
    right: step.right?.place ?? null
  }))
}

const edits = (left: readonly string[], right: readonly string[]): IndexStep[] =>
  indexSteps(editSteps, left, right)

const positions = (left: readonly string[], right: readonly string[]): IndexStep[] =>
  indexSteps(positionalSteps, left, right)

describe('editSteps', () => {
  it('matches the longest common run and drops from the left first on a tie', () => {
    expect(edits(['a', 'b'], ['b', 'a'])).toEqual([
      { left: 0, right: null },
      { left: 1, right: 0 },
      { left: null, right: 1 }
    ])
    expect(edits(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual([
      { left: 0, right: 0 },
      { left: 1, right: null },
      { left: null, right: 1 },
      { left: 2, right: 2 }
    ])
  })

  it('finds the longer of two possible alignments', () => {
    const steps = edits(['x', 'a', 'b', 'c'], ['a', 'b', 'c', 'x'])
    expect(steps.filter((step) => step.left !== null && step.right !== null)).toHaveLength(3)
  })

  it('runs out one side after the other ends', () => {
    expect(edits(['a'], ['a', 'b', 'c'])).toEqual([
      { left: 0, right: 0 },
      { left: null, right: 1 },
      { left: null, right: 2 }
    ])
    expect(edits(['a', 'b'], [])).toEqual([
      { left: 0, right: null },
      { left: 1, right: null }
    ])
    expect(edits([], [])).toEqual([])
  })
})

describe('positionalSteps and oneSidedSteps', () => {
  it('pairs equal entries at equal positions and splits the rest', () => {
    expect(positions(['a', 'b', 'c'], ['a', 'x'])).toEqual([
      { left: 0, right: 0 },
      { left: 1, right: null },
      { left: null, right: 1 },
      { left: 2, right: null }
    ])
    expect(positions([], ['a'])).toEqual([{ left: null, right: 0 }])
  })

  it('puts each entry on its own side, and answers nothing for none', () => {
    expect(oneSidedSteps('right', [])).toEqual([])
    expect(oneSidedSteps('right', ['p', 'q'])).toEqual([
      { left: null, right: 'p' },
      { left: null, right: 'q' }
    ])
    expect(oneSidedSteps('left', ['p'])).toEqual([{ left: 'p', right: null }])
  })
})

describe('rowSignature and rowKey', () => {
  it('trims trailing blanks only, and tells a number from its digits', () => {
    expect(rowSignature(['a', 1, null, ''])).toBe(rowSignature(['a', 1]))
    expect(rowSignature(['', 'a'])).not.toBe(rowSignature(['a']))
    expect(rowSignature([1])).not.toBe(rowSignature(['1']))
    expect(rowSignature([null, ''])).toBe('[]')
  })

  it('names a row by the text of its key column, tagged or not', () => {
    const rows = [[1, 'a'], [null], [], [{ shown: 'id', behind: '=A1', isExact: false }]]
    expect(rows.map((row) => rowKey(row, 0))).toEqual(['1', '', '', 'id'])
    expect(rows.map((row) => rowKey(row, 1))).toEqual(['a', '', '', ''])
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

  it('pairs a gap by the key column it is told', () => {
    const rows = { left: [[1, 'x']], right: [[2, 'x']] }
    expect(statuses(alignRows(rows.left, rows.right))).toEqual(['removed', 'added'])
    expect(statuses(alignRows(rows.left, rows.right, { keyColumn: 1 }))).toEqual(['changed'])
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

const sideRow = (cells: readonly string[], key: string): SideRow<string> => ({
  index: 0,
  compared: cells,
  shown: cells.map((cell) => cell.toUpperCase()),
  key
})

describe('alignSides', () => {
  it('pairs a gap by the key each row carries, and shows what each row shows', () => {
    const sides = { left: [sideRow(['a', '1'], 'k')], right: [sideRow(['b', '1'], 'k')] }
    expect(alignSides(sides, {})).toEqual([
      {
        status: 'changed',
        left: ['A', '1'],
        right: ['B', '1'],
        leftIndex: 0,
        rightIndex: 0,
        changed: [0]
      }
    ])
  })

  it('shows a matched row as it is shown, not as it was compared', () => {
    const sides = { left: [sideRow(['a'], '')], right: [sideRow(['a'], '')] }
    expect(alignSides(sides, {})[0]).toMatchObject({ status: 'same', left: ['A'], right: ['A'] })
  })
})
