import type { ComparableCell } from './TaggedCell'
import type { CellMeta } from '../Sheet/CellMeta'
import type { CellValue } from '../Sheet/CellValue'

function standsBehind(meta: CellMeta): string {
  if (meta.isError) return '#'
  return meta.formula ? `=${meta.normalForm ?? meta.formula}` : ''
}

function hasMoreThanValue(meta: CellMeta): boolean {
  return Boolean(meta.formula) || meta.isError === true || meta.isTemporal === true
}

// The raw value where there is nothing to add: most cells, and no allocation for them.
export function comparableCell(
  cell: CellValue | undefined,
  meta: CellMeta | null | undefined
): ComparableCell {
  const shown = cell ?? null
  if (!meta || !hasMoreThanValue(meta)) return shown
  return { shown, behind: standsBehind(meta), isExact: meta.isTemporal === true }
}
