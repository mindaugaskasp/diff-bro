import { metaKeyOf } from './metaKeyOf'
import type { CellMeta } from './Sheet'
import type { MetaIndex } from '../SheetDiff/SheetDiff'

export function metaAt(
  index: MetaIndex,
  row: number | null | undefined,
  column: number | null
): CellMeta | null {
  if (row === null || row === undefined || column === null) return null
  return index.get(metaKeyOf(row, column)) ?? null
}
