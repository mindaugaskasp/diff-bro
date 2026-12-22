import type { StreamRow } from './StreamRow'
// The run of lines one side needs to fill these rows, or null where that
// side has no line in any of them. Line numbers only rise through the
// rows, so the first and the last bound the whole run.
export function lineSpanOf(
  rows: readonly StreamRow[],
  side: 'left' | 'right'
): { from: number; to: number } | null {
  const lines = rows
    .map((row) => (side === 'left' ? row.leftLine : row.rightLine))
    .filter((line) => line !== null)
  const [first, last] = [lines[0], lines.at(-1)]
  return first === undefined || last === undefined ? null : { from: first, to: last + 1 }
}
