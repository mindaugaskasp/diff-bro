import type { QuickLookRow } from './QuickLookRow'

interface RowMark {
  readonly icon: string
  readonly hue: string | null
  // Drawn with no well behind it.
  readonly isBare: boolean
}

interface Marking {
  readonly isToolsOpen: boolean
  // The icon of a snippet's kind, by the language it shows as.
  readonly iconOf: (lang: string) => string
}

type Row = Pick<QuickLookRow, 'kind' | 'lang' | 'icon'>

const MARKS: Partial<Record<QuickLookRow['kind'], (row: Row, marking: Marking) => RowMark>> = {
  snippet: (row, marking) => ({
    icon: marking.iconOf(row.lang ?? ''),
    hue: 'snippet',
    isBare: false
  }),
  tools: (_row, marking) => ({
    icon: marking.isToolsOpen ? 'chevron-down' : 'chevron-right',
    hue: null,
    isBare: true
  }),
  create: () => ({ icon: 'plus', hue: null, isBare: false })
}

// What a row leads with.
export function rowMark(row: Row, marking: Marking): RowMark {
  return MARKS[row.kind]?.(row, marking) ?? { icon: row.icon ?? '', hue: null, isBare: false }
}
