import type { TreeRow } from '../Structure/TreeRow'

export interface StructureChange {
  readonly key: string
  // Its place among the rows drawn.
  readonly row: number
}

// What changed among the rows drawn, in the order drawn.
export function structureChanges(rows: readonly TreeRow[]): StructureChange[] {
  return rows.flatMap((row, place) =>
    row.status === 'same' ? [] : [{ key: String(row.path), row: place }]
  )
}
