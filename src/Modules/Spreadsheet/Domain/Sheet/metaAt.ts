import { metaKeyOf } from './metaKeyOf'
import type { MetaIndex } from '../SheetDiff/SheetDiff'
import type { CellMeta } from './CellMeta'

export function metaAt(
  index: MetaIndex,
  row: number | null | undefined,
  column: number | null
): CellMeta | null {
  if (row === null || row === undefined || column === null) return null
  return index.get(metaKeyOf(row, column)) ?? null
}
