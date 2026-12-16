import { isInlineEditable } from './isInlineEditable'
import type { QuickLookRow } from './QuickLookRow'

type Row = Pick<QuickLookRow, 'kind' | 'isSecret' | 'lang'>

export interface OpenFolds {
  readonly isToolsOpen: boolean
  readonly isLibraryOpen?: boolean
}

const OPEN = 'quickLookResults.enter.open'
const foldHint = (isOpen: boolean): string =>
  isOpen ? 'quickLookResults.enter.hide' : 'quickLookResults.enter.show'

const HINTS: Partial<Record<QuickLookRow['kind'], (row: Row, folds: OpenFolds) => string>> = {
  snippet: (row) =>
    isInlineEditable(row) ? 'quickLookResults.enter.edit' : 'quickLookFooter.openInApp',
  command: () => OPEN,
  create: () => 'quickLookResults.enter.create',
  tools: (_row, folds) => foldHint(folds.isToolsOpen),
  library: (_row, folds) => foldHint(folds.isLibraryOpen === true)
}

// What Enter does on a row, as a key of the catalogue; null for no row.
export function enterHintKey(row: Row | null | undefined, folds: OpenFolds): string | null {
  return row ? (HINTS[row.kind]?.(row, folds) ?? null) : null
}
