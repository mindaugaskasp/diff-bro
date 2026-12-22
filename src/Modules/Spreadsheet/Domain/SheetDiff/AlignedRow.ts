import type { CellValue } from '../Sheet/CellValue'
import type { RowStatus } from './RowStatus'

export interface AlignedRow<TCell = CellValue> {
  readonly status: RowStatus
  readonly left: readonly TCell[] | null
  readonly right: readonly TCell[] | null
  readonly leftIndex: number | null
  readonly rightIndex: number | null
  readonly changed: readonly number[]
}
