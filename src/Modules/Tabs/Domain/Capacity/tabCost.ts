import type { TabLike } from '../Tab/DiffTab'
import type { TabSide } from '../Tab/TabSnapshot'

const lengthOf = (held: unknown): number => (typeof held === 'string' ? held.length : 0)

// A grid's cells: its rows by the width of its first.
function cellsIn(rows: unknown): number {
  if (!Array.isArray(rows)) return 0
  const first: unknown = rows[0]
  return rows.length * (Array.isArray(first) ? first.length : 0)
}

function cellsOf(sheets: unknown): number {
  if (!Array.isArray(sheets)) return 0
  return sheets.reduce<number>((cells, sheet: unknown) => {
    const rows: unknown =
      typeof sheet === 'object' && sheet !== null ? Reflect.get(sheet, 'rows') : []
    return cells + cellsIn(rows)
  }, 0)
}

// A streamed side is a path, so it costs nothing to hold; a grid costs its
// cells.
function sideCost(side: TabSide | null | undefined): number {
  if (!side || side.kind === 'streamed') return 0
  return side.kind === 'spreadsheet' ? cellsOf(side.sheets) : lengthOf(side.content)
}

// What one tab holds, in characters. A plain count of tabs charged a
// streamed pair that holds nothing the rent of two large files.
export function tabCost(tab: TabLike): number {
  const held = tab?.snapshot ?? {}
  const sides = [held.left, held.right, held.pasteLeftFile, held.pasteRightFile]
  const typed = lengthOf(held.pasteLeft) + lengthOf(held.pasteRight)
  return sides.reduce((cost, side) => cost + sideCost(side), typed)
}
