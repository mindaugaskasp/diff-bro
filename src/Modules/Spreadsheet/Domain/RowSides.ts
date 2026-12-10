import type { ComparableRow } from './TaggedCell'

// Two sheets' rows as the diff sees them, with one pairing key per row.
export interface RowSides {
  readonly leftRows: readonly ComparableRow[]
  readonly rightRows: readonly ComparableRow[]
  readonly leftKeys: readonly string[]
  readonly rightKeys: readonly string[]
}
