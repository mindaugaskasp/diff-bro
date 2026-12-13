import type { ComparableCell } from '../Tolerance/TaggedCell'
import type { RowSides } from './RowSides'
import type { AlignedRow } from '../SheetDiff/SheetDiff'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'

// Nothing differing once the tolerance is applied means the rows are the same.
export function pairedRow(
  sides: RowSides,
  indices: { readonly left: number; readonly right: number },
  policy: TolerancePolicy
): AlignedRow<ComparableCell> {
  const left = sides.leftRows[indices.left] ?? []
  const right = sides.rightRows[indices.right] ?? []
  const changed = policy.changedColumns(left, right)
  return {
    status: changed.length > 0 ? 'changed' : 'same',
    left,
    right,
    leftIndex: indices.left,
    rightIndex: indices.right,
    changed
  }
}
