import { metaKeyOf } from './metaKeyOf'
import type { Sheet } from './Sheet'
import type { MetaIndex } from '../SheetDiff/SheetDiff'
import type { CellMeta } from './CellMeta'

const EMPTY: MetaIndex = new Map<number, CellMeta>()

// One shared empty index for every sheet that carries no extras.
export function metaIndexOf(sheet: Sheet | null): MetaIndex {
  if (!sheet || sheet.cells.length === 0) return EMPTY
  return new Map(sheet.cells.map(([row, column, meta]) => [metaKeyOf(row, column), meta]))
}
