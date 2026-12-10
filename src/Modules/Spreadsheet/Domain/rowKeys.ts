import type { ComparableCell, ComparableRow } from './TaggedCell'

function keyText(cell: ComparableCell | undefined): string {
  const shown = cell !== null && typeof cell === 'object' ? cell.shown : cell
  return String(shown ?? '')
}

// One pairing key per row: the text of its key column.
export function rowKeys(rows: readonly ComparableRow[], keyColumn: number): string[] {
  return rows.map((row) => keyText(row[keyColumn]))
}
