import type { AlignedRow } from '../SheetDiff/SheetDiff'

export function oneSidedRow<TCell>(
  status: 'added' | 'removed',
  row: readonly TCell[],
  index: number
): AlignedRow<TCell> {
  if (status === 'removed') {
    return { status, left: row, right: null, leftIndex: index, rightIndex: null, changed: [] }
  }
  return { status, left: null, right: row, leftIndex: null, rightIndex: index, changed: [] }
}
