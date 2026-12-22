import type { EditStep } from './EditStep'
import { editSteps } from './editSteps'
import { gapEntries } from './gapEntries'
import { positionalSteps } from './positionalSteps'
import type { RowSides } from './RowSides'
import { rowSignature } from './rowSignature'
import type { SideRow } from './SideRow'
import { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import type { AlignChoices } from '../SheetDiff/AlignChoices'
import type { AlignedRow } from '../SheetDiff/AlignedRow'

const DEFAULT_BUDGET = 4_000_000

type Step<TCell> = EditStep<SideRow<TCell>>

interface Match<TCell> {
  readonly left: SideRow<TCell>
  readonly right: SideRow<TCell>
}

const signatureOf = (row: SideRow<unknown>): string => rowSignature(row.compared)

function stepsOf<TCell>(sides: RowSides<TCell>, budget: number): Step<TCell>[] {
  const { left, right } = sides
  return left.length * right.length > budget
    ? positionalSteps(left, right, signatureOf)
    : editSteps(left, right, signatureOf)
}

function sameRow<TCell>(match: Match<TCell>): AlignedRow<TCell> {
  return {
    status: 'same',
    left: match.left.shown,
    right: match.right.shown,
    leftIndex: match.left.index,
    rightIndex: match.right.index,
    changed: []
  }
}

const isMatch = <TCell>(step: Step<TCell>): step is Match<TCell> =>
  step.left !== null && step.right !== null

// Identical rows anchor the alignment, so an insert cannot turn the rows below it into false changes.
export function alignSides<TCell>(
  sides: RowSides<TCell>,
  choices: AlignChoices
): AlignedRow<TCell>[] {
  const policy = new TolerancePolicy(choices.tolerance ?? null)
  const entries: AlignedRow<TCell>[] = []
  let gap: Step<TCell>[] = []
  for (const step of stepsOf(sides, choices.maxProduct ?? DEFAULT_BUDGET)) {
    if (!isMatch(step)) {
      gap.push(step)
      continue
    }
    entries.push(...gapEntries(gap, policy), sameRow(step))
    gap = []
  }
  return [...entries, ...gapEntries(gap, policy)]
}
