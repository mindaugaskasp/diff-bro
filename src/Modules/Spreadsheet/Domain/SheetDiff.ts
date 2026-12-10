import type { CellMeta, CellValue, SheetRow } from './Sheet'

// How close two numbers must be to count as the same figure.
export interface Tolerance {
  readonly abs?: number | null | undefined
  readonly pct?: number | null | undefined
}

// One column of the grid's display order. `left` and `right` index into that
// side's own rows; null means the column is absent there.
export interface AlignedColumn {
  readonly left: number | null
  readonly right: number | null
  readonly name: string
}

export type PairedColumn = AlignedColumn & { readonly left: number; readonly right: number }

type RowStatus = 'same' | 'changed' | 'added' | 'removed'

export interface AlignedRow<TCell = CellValue> {
  readonly status: RowStatus
  readonly left: readonly TCell[] | null
  readonly right: readonly TCell[] | null
  readonly leftIndex: number | null
  readonly rightIndex: number | null
  readonly changed: readonly number[]
}

export interface RowEntry extends AlignedRow {
  // Columns whose value held while what stands behind it did not.
  readonly formulaChanged: readonly number[]
}

export interface AlignChoices {
  readonly tolerance?: Tolerance | null | undefined
  // The column whose value pairs a removed row with an added one.
  readonly keyColumn?: number | undefined
  // Past this many row pairs the rows align by position.
  readonly maxProduct?: number | undefined
  readonly leftKeys?: readonly string[] | undefined
  readonly rightKeys?: readonly string[] | undefined
}

export interface DiffChoices {
  readonly tolerance?: Tolerance | null | undefined
  // Per sheet name: the display columns that name a row.
  readonly keyColumns?: ReadonlyMap<string, readonly number[]> | undefined
  readonly keyColumn?: number | undefined
  readonly maxProduct?: number | undefined
}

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
