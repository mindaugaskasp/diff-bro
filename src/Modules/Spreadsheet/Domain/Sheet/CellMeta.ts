export interface CellMeta {
  readonly formula?: string
  // The formula in R1C1 form, so where the cell sits stops mattering.
  readonly normalForm?: string
  readonly display?: string
  readonly isError?: boolean
  // The number is a date serial, which no tolerance may touch.
  readonly isTemporal?: boolean
}
