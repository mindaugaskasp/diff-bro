import type { ComparableRow } from './TaggedCell'

export interface RowSides {
  readonly leftRows: readonly ComparableRow[]
  readonly rightRows: readonly ComparableRow[]
  readonly leftKeys: readonly string[]
  readonly rightKeys: readonly string[]
}
