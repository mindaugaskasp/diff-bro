import { comparableCell } from '../Tolerance/comparableCell'
import { metaAt } from '../Sheet/metaAt'
import type { SheetRow } from '../Sheet/Sheet'
import type { AlignedRow, MetaIndex, RowEntry } from './SheetDiff'
import type { SheetPair } from './SheetPair'
import type { ComparableCell } from '../Tolerance/TaggedCell'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'

interface RowSide {
  readonly row: SheetRow | null
  readonly rowAt: number | null
  readonly meta: MetaIndex
}

function taggedAt(side: RowSide, column: number | null): ComparableCell {
  const cell = column === null ? null : side.row?.[column]
  return comparableCell(cell, metaAt(side.meta, side.rowAt, column))
}

function sideOf(rows: readonly SheetRow[], index: number | null, meta: MetaIndex): RowSide {
  return { row: index === null ? null : (rows[index] ?? null), rowAt: index, meta }
}

// Puts the real values back in place of the comparison view, and each changed column at its display index.
export function rowEntryOf(
  aligned: AlignedRow<ComparableCell>,
  pair: SheetPair & { readonly displayAt: readonly number[] },
  policy: TolerancePolicy
): RowEntry {
  const left = sideOf(pair.left.rows, aligned.leftIndex, pair.leftMeta)
  const right = sideOf(pair.right.rows, aligned.rightIndex, pair.rightMeta)
  const shown = aligned.changed.map((column) => pair.displayAt[column] ?? column)
  const isValueChange = (display: number): boolean => {
    const column = pair.columns[display]
    const before = taggedAt(left, column?.left ?? null)
    return !policy.isSameValue(before, taggedAt(right, column?.right ?? null))
  }
  const isChanged = aligned.status === 'changed'
  return {
    ...aligned,
    left: left.row,
    right: right.row,
    changed: isChanged ? shown.filter(isValueChange) : shown,
    formulaChanged: isChanged ? shown.filter((display) => !isValueChange(display)) : []
  }
}
