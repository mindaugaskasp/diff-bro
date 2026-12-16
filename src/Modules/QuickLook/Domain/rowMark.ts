import { isInlineEditable } from './isInlineEditable'
import type { QuickLookRow } from './QuickLookRow'

interface RowMark {
  readonly icon: string
  readonly hue: string | null
  // Drawn with no well behind it.
  readonly isBare: boolean
  // Trails the name: a secret, or a snippet Enter takes to the main window.
  readonly badge: 'lock' | 'external-link' | null
}

interface Marking {
  readonly isToolsOpen: boolean
  readonly isLibraryOpen?: boolean
  // The icon of a snippet's kind, by the language it shows as.
  readonly iconOf: (lang: string) => string
}

type Row = Pick<QuickLookRow, 'kind' | 'lang' | 'icon' | 'hue' | 'isSecret'>

const chevron = (isOpen: boolean): RowMark => ({
  icon: isOpen ? 'chevron-down' : 'chevron-right',
  hue: null,
  isBare: true,
  badge: null
})

function snippetBadge(row: Row): RowMark['badge'] {
  if (row.isSecret === true) return 'lock'
  return isInlineEditable(row) ? null : 'external-link'
}

const MARKS: Partial<Record<QuickLookRow['kind'], (row: Row, marking: Marking) => RowMark>> = {
  snippet: (row, marking) => ({
    icon: marking.iconOf(row.lang ?? ''),
    hue: 'snippet',
    isBare: false,
    badge: snippetBadge(row)
  }),
  tools: (_row, marking) => chevron(marking.isToolsOpen),
  library: (_row, marking) => chevron(marking.isLibraryOpen === true),
  create: () => ({ icon: 'plus', hue: null, isBare: false, badge: null })
}

export function rowMark(row: Row, marking: Marking): RowMark {
  return (
    MARKS[row.kind]?.(row, marking) ?? {
      icon: row.icon ?? '',
      hue: row.hue ?? null,
      isBare: false,
      badge: null
    }
  )
}
