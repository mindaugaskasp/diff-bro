import type { ComparisonView } from './ComparisonView'

// Whether each side is named over its own half, or both together at the
// top right.
export function hasSplitPanes(view: ComparisonView): boolean {
  if (view.ready !== true || view.comparableKind === 'spreadsheet') return true
  const isSplittable = view.comparableKind === 'text' || view.comparableKind === 'diagram'
  return isSplittable && view.renderSideBySide === true
}
