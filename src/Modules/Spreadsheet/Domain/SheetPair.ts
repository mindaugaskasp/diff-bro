import type { Sheet } from './Sheet'
import type { AlignedColumn, MetaIndex } from './SheetDiff'

// Two sheets of one name with their columns aligned.
export interface SheetPair {
  readonly left: Sheet
  readonly right: Sheet
  readonly columns: readonly AlignedColumn[]
  readonly leftMeta: MetaIndex
  readonly rightMeta: MetaIndex
}
