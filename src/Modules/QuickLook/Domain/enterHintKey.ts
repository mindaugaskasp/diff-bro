import { isInlineEditable } from './isInlineEditable'
import type { QuickLookRow } from './QuickLookRow'

type Row = Pick<QuickLookRow, 'kind' | 'isSecret' | 'lang'>

const OPEN = 'quickLookResults.enter.open'

const HINTS: Partial<Record<QuickLookRow['kind'], (row: Row, isToolsOpen: boolean) => string>> = {
  snippet: (row) => (isInlineEditable(row) ? 'quickLookResults.enter.edit' : OPEN),
  command: () => OPEN,
  create: () => 'quickLookResults.enter.create',
  tools: (_row, isToolsOpen) =>
    isToolsOpen ? 'quickLookResults.enter.hide' : 'quickLookResults.enter.show'
}

// What Enter does on a row, as a key of the catalogue; null for no row.
export function enterHintKey(row: Row | null | undefined, isToolsOpen = false): string | null {
  return row ? (HINTS[row.kind]?.(row, isToolsOpen) ?? null) : null
}
