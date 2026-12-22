import type { SideRow } from './SideRow'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import type { AlignedRow } from '../SheetDiff/AlignedRow'

// Nothing differing once the tolerance is applied means the rows are the same.
export function pairedRow<TCell>(
  left: SideRow<TCell>,
  right: SideRow<TCell>,
  policy: TolerancePolicy
): AlignedRow<TCell> {
  const changed = policy.changedColumns(left.compared, right.compared)
  return {
    status: changed.length > 0 ? 'changed' : 'same',
    left: left.shown,
    right: right.shown,
    leftIndex: left.index,
    rightIndex: right.index,
    changed
  }
}
