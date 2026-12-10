import type { CellMeta, CellValue } from './Sheet'

function plainText(cell: CellValue | undefined): string {
  if (cell === null || cell === undefined) return ''
  if (typeof cell === 'boolean') return cell ? 'TRUE' : 'FALSE'
  return String(cell)
}

// What one cell shows: its formula on request, its formatted text, or its value.
export function cellText(
  cell: CellValue | undefined,
  meta: CellMeta | null,
  isShowingFormulas: boolean
): string {
  if (isShowingFormulas && meta?.formula) return `=${meta.formula}`
  return meta?.display ?? plainText(cell)
}
