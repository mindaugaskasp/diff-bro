import type { Sheet } from '../Sheet/Sheet'
import type { AlignedColumn, MetaIndex } from './SheetDiff'

export interface SheetPair {
  readonly left: Sheet
  readonly right: Sheet
  readonly columns: readonly AlignedColumn[]
  readonly leftMeta: MetaIndex
  readonly rightMeta: MetaIndex
}
