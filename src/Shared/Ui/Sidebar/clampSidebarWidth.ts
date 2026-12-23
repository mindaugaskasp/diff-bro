import { SIDEBAR_WIDTH_RANGE } from './sidebarWidthRange'

export function clampSidebarWidth(width: unknown): number {
  const asked = Math.round(Number(width))
  if (width === null || !Number.isFinite(asked)) return SIDEBAR_WIDTH_RANGE.designed
  return Math.max(SIDEBAR_WIDTH_RANGE.least, Math.min(SIDEBAR_WIDTH_RANGE.most, asked))
}
