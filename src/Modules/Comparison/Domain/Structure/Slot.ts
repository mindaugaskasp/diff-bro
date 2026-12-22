import type { TreeRow } from './TreeRow'

// Where one row goes: the rows so far, and its place among them.
export interface Slot {
  readonly rows: TreeRow[]
  readonly label: string
  readonly path: string | null
  readonly parent: string | null
  readonly depth: number
}
