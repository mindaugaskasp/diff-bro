import type { TreeRow } from './TreeRow'

export interface StructureDiff {
  readonly rows: TreeRow[]
  // Rows past the cap: counted, and not handed back.
  readonly hiddenCount: number
  readonly stats: { added: number; removed: number; changed: number }
}
