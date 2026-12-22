import type { CellMeta } from '../Sheet/CellMeta'
import type { SheetRow } from '../Sheet/SheetRow'
import type { AlignedColumn } from './AlignedColumn'
import type { RowEntry } from './RowEntry'
export type PairedColumn = AlignedColumn & { readonly left: number; readonly right: number }

export type MetaIndex = ReadonlyMap<number, CellMeta>

export interface SheetState {
  readonly isHidden: boolean
  readonly hasFormulas: boolean
  readonly leftMeta: MetaIndex
  readonly rightMeta: MetaIndex
  readonly leftHidden: ReadonlySet<number>
  readonly rightHidden: ReadonlySet<number>
}

export interface ChangeStats {
  readonly changed: number
  readonly added: number
  readonly removed: number
}

export interface SheetDiff extends SheetState {
  readonly name: string
  readonly present: 'both' | 'left' | 'right'
  readonly rows: readonly RowEntry[]
  readonly stats: ChangeStats
  readonly columns: readonly AlignedColumn[]
  readonly columnsAdded: number
  readonly columnsRemoved: number
  readonly changes: number
  // Null when the columns paired by position.
  readonly headerRows: { readonly left: number; readonly right: number } | null
  readonly duplicateKeys: number
}

export type Rows = readonly SheetRow[]
