import type { ComparableCell, ComparableRow } from '../Tolerance/TaggedCell'
import type { EditStep } from './EditStep'
import { editSteps } from './editSteps'
import { gapEntries } from './gapEntries'
import { positionalSteps } from './positionalSteps'
import { rowKeys } from './rowKeys'
import { rowSignature } from './rowSignature'
import type { RowSides } from './RowSides'
import type { AlignChoices, AlignedRow } from '../SheetDiff/SheetDiff'
import { TolerancePolicy } from '../Tolerance/TolerancePolicy'

const DEFAULT_BUDGET = 4_000_000

function stepsOf(sides: RowSides, budget: number): EditStep[] {
  const left = sides.leftRows.map(rowSignature)
  const right = sides.rightRows.map(rowSignature)
  return left.length * right.length > budget ? positionalSteps(left, right) : editSteps(left, right)
}

function sameRow(sides: RowSides, left: number, right: number): AlignedRow<ComparableCell> {
  return {
    status: 'same',
    left: sides.leftRows[left] ?? [],
    right: sides.rightRows[right] ?? [],
    leftIndex: left,
    rightIndex: right,
    changed: []
  }
}

function sidesOf(
  leftRows: readonly ComparableRow[],
  rightRows: readonly ComparableRow[],
  choices: AlignChoices
): RowSides {
  const keyColumn = choices.keyColumn ?? 0
  return {
    leftRows,
    rightRows,
    leftKeys: choices.leftKeys ?? rowKeys(leftRows, keyColumn),
    rightKeys: choices.rightKeys ?? rowKeys(rightRows, keyColumn)
  }
}

const isMatch = (step: EditStep): step is { left: number; right: number } =>
  step.left !== null && step.right !== null

// Identical rows anchor the alignment, so an insert cannot turn the rows below it into false changes.
export function alignRows(
  leftRows: readonly ComparableRow[],
  rightRows: readonly ComparableRow[],
  choices: AlignChoices = {}
): AlignedRow<ComparableCell>[] {
  const sides = sidesOf(leftRows, rightRows, choices)
  const policy = new TolerancePolicy(choices.tolerance ?? null)
  const entries: AlignedRow<ComparableCell>[] = []
  let gap: EditStep[] = []
  for (const step of stepsOf(sides, choices.maxProduct ?? DEFAULT_BUDGET)) {
    if (!isMatch(step)) {
      gap.push(step)
      continue
    }
    entries.push(...gapEntries(gap, sides, policy), sameRow(sides, step.left, step.right))
    gap = []
  }
  return [...entries, ...gapEntries(gap, sides, policy)]
}
