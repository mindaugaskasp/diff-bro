import type { AlignedRow } from './AlignedRow'

export interface RowEntry extends AlignedRow {
  // Columns whose value held while what stands behind it did not.
  readonly formulaChanged: readonly number[]
}
