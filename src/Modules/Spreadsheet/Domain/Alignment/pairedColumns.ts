import type { AlignedColumn, PairedColumn } from '../SheetDiff/SheetDiff'

export function pairedColumns(columns: readonly AlignedColumn[]): PairedColumn[] {
  return columns.filter(
    (column): column is PairedColumn => column.left !== null && column.right !== null
  )
}
