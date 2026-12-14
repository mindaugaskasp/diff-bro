import type { ComparableCell, ComparableRow } from '../Tolerance/TaggedCell'

function keyText(cell: ComparableCell | undefined): string {
  const shown = cell !== null && typeof cell === 'object' ? cell.shown : cell
  return String(shown ?? '')
}

export function rowKey(row: ComparableRow, keyColumn: number): string {
  return keyText(row[keyColumn])
}
