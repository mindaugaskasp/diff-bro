import type { CellValue } from '../Sheet/CellValue'
// The value and what stands behind it stay apart, so a tolerance can forgive the one and still catch the other.
export interface TaggedCell {
  readonly shown: CellValue
  // '=' and the formula, '#' for an error, '' for neither.
  readonly behind: string
  readonly isExact: boolean
}

export type ComparableCell = CellValue | TaggedCell

export type ComparableRow = readonly ComparableCell[]
