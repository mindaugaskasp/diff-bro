export type CellValue = string | number | boolean | null

export type SheetRow = readonly CellValue[]

// What a cell carries beyond its value. An absent field has nothing to say.
export interface CellMeta {
  readonly formula?: string
  // The formula in R1C1 form, so where the cell sits stops mattering.
  readonly normalForm?: string
  readonly display?: string
  readonly isError?: boolean
  // The number is a date serial, which no tolerance may touch.
  readonly isTemporal?: boolean
}

export type CellMetaEntry = readonly [row: number, column: number, meta: CellMeta]

export interface SheetGrid {
  readonly rows: readonly SheetRow[]
  readonly cells: readonly CellMetaEntry[]
  readonly hiddenRows: readonly number[]
}

export interface Sheet extends SheetGrid {
  readonly name: string
  readonly isHidden: boolean
}

export interface Workbook {
  readonly sheets: readonly Sheet[]
}
