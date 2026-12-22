import type { CellMetaEntry } from './CellMetaEntry'
import type { SheetRow } from './SheetRow'

export interface SheetGrid {
  readonly rows: readonly SheetRow[]
  readonly cells: readonly CellMetaEntry[]
  readonly hiddenRows: readonly number[]
}
