import type { Sheet } from '../Sheet/Sheet'
import type { MetaIndex } from './SheetDiff'
import type { AlignedColumn } from './AlignedColumn'

export interface SheetPair {
  readonly left: Sheet
  readonly right: Sheet
  readonly columns: readonly AlignedColumn[]
  readonly leftMeta: MetaIndex
  readonly rightMeta: MetaIndex
}
