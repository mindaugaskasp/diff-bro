import type { ComparableRow } from '../Tolerance/TaggedCell'

// The row as JSON with its trailing blanks trimmed, so ["a",1] is ["a",1,null,""].
export function rowSignature(row: ComparableRow): string {
  const cells = row.map((cell) => cell ?? '')
  let end = cells.length
  while (end > 0 && cells[end - 1] === '') end -= 1
  return JSON.stringify(cells.slice(0, end))
}
