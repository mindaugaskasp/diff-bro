import type { QuickLookRow } from './QuickLookRow'

// The launcher has no diagram viewer and no dialog to fill a prompt.
const MAIN_WINDOW_LANGUAGES = new Set(['mermaid', 'claude'])

type Row = Pick<QuickLookRow, 'kind' | 'isSecret' | 'lang'>

// Whether Enter opens a row in the launcher's own editor. A secret is
// never drawn here.
export function isInlineEditable(row: Row | null | undefined): boolean {
  if (row?.kind !== 'snippet' || row.isSecret === true) return false
  return !MAIN_WINDOW_LANGUAGES.has(row.lang ?? '')
}
