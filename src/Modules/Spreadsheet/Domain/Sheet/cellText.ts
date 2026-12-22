import type { CellMeta } from './CellMeta'
import type { CellValue } from './CellValue'
function plainText(cell: CellValue | undefined): string {
  if (cell === null || cell === undefined) return ''
  if (typeof cell === 'boolean') return cell ? 'TRUE' : 'FALSE'
  return String(cell)
}

export function cellText(
  cell: CellValue | undefined,
  meta: CellMeta | null,
  isShowingFormulas: boolean
): string {
  if (isShowingFormulas && meta?.formula) return `=${meta.formula}`
  return meta?.display ?? plainText(cell)
}
