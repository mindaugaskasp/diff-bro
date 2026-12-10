import type { CellValue } from './Sheet'

// A cell's identity for the diff where its value is not the whole of it. The value
// and what stands behind it stay apart, so a tolerance can forgive the one while
// the other going away is still caught.
export interface TaggedCell {
  readonly shown: CellValue
  // '=' and the formula, '#' for an error, '' for neither.
  readonly behind: string
  readonly isExact: boolean
}

export type ComparableCell = CellValue | TaggedCell

export type ComparableRow = readonly ComparableCell[]
