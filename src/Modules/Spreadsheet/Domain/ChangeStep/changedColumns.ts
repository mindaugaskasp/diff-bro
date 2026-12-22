import type { RowEntry } from '../SheetDiff/SheetDiff'

const ascending = (near: number, far: number): number => near - far

// The display columns of a row's changed cells, each once; null stands for a
// whole row that came, went, or changed in no cell that is drawn.
export function changedColumns(entry: RowEntry): readonly (number | null)[] {
  if (entry.status === 'same') return []
  const cells = [...new Set([...entry.changed, ...entry.formulaChanged])].toSorted(ascending)
  return entry.status === 'changed' && cells.length > 0 ? cells : [null]
}
