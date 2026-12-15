import { isSelectableRow } from './isSelectableRow'

// Where the selection lands when asked for a row: that one or the next
// that can hold it, else the last before it.
export function selectableIndex(rows: readonly { readonly kind: string }[], from: number): number {
  const after = rows.findIndex((row, place) => place >= from && isSelectableRow(row))
  return after >= 0
    ? after
    : Math.max(
        0,
        rows.findLastIndex((row) => isSelectableRow(row))
      )
}
