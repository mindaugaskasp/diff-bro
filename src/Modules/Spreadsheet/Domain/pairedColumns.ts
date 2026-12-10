import type { AlignedColumn, PairedColumn } from './SheetDiff'

// The aligned columns present on both sides: the ones a diff can compare.
export function pairedColumns(columns: readonly AlignedColumn[]): PairedColumn[] {
  return columns.filter(
    (column): column is PairedColumn => column.left !== null && column.right !== null
  )
}
