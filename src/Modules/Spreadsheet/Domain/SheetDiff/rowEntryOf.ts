import { comparableCell } from '../Tolerance/comparableCell'
import { metaAt } from '../Sheet/metaAt'
import type { MetaIndex } from './SheetDiff'
import type { ComparableCell } from '../Tolerance/TaggedCell'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import type { SheetRow } from '../Sheet/SheetRow'
import type { AlignedRow } from './AlignedRow'
import type { RowEntry } from './RowEntry'

interface DisplayedPair {
  readonly display: number
  readonly left: number
  readonly right: number
}

export interface RowEntryContext {
  readonly leftMeta: MetaIndex
  readonly rightMeta: MetaIndex
  // In the order the alignment compared them.
  readonly pairs: readonly DisplayedPair[]
}

interface RowSide {
  readonly row: SheetRow | null
  readonly rowAt: number | null
  readonly meta: MetaIndex
}

function taggedAt(side: RowSide, column: number): ComparableCell {
  return comparableCell(side.row?.[column], metaAt(side.meta, side.rowAt, column))
}

const displayOf = (paired: DisplayedPair): number => paired.display

// Each changed column at its display index, split into a changed value and a changed formula behind a held one.
export function rowEntryOf(
  aligned: AlignedRow,
  context: RowEntryContext,
  policy: TolerancePolicy
): RowEntry {
  const left = { row: aligned.left, rowAt: aligned.leftIndex, meta: context.leftMeta }
  const right = { row: aligned.right, rowAt: aligned.rightIndex, meta: context.rightMeta }
  const shown = context.pairs.filter((_paired, place) => aligned.changed.includes(place))
  const isValueChange = (paired: DisplayedPair): boolean =>
    !policy.isSameValue(taggedAt(left, paired.left), taggedAt(right, paired.right))
  const isChanged = aligned.status === 'changed'
  return {
    ...aligned,
    changed: (isChanged ? shown.filter(isValueChange) : shown).map(displayOf),
    formulaChanged: isChanged ? shown.filter((paired) => !isValueChange(paired)).map(displayOf) : []
  }
}
