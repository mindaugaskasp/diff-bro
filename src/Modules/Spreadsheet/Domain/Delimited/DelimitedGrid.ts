import type { DelimitedRow } from './DelimitedRow'

export interface DelimitedGrid {
  readonly rows: DelimitedRow[]
  readonly isTruncated: boolean
}
