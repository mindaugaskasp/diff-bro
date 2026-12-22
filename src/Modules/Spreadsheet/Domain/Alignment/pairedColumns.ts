import type { PairedColumn } from '../SheetDiff/SheetDiff'
import type { AlignedColumn } from '../SheetDiff/AlignedColumn'

export function pairedColumns(columns: readonly AlignedColumn[]): PairedColumn[] {
  return columns.filter(
    (column): column is PairedColumn => column.left !== null && column.right !== null
  )
}
