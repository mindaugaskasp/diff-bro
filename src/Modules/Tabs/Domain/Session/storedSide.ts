import type { TabSide } from '../Tab/TabSnapshot'

const textOf = (held: unknown): string | null => (typeof held === 'string' ? held : null)

function gridOf(side: TabSide): Pick<TabSide, 'kind' | 'sheets'> | null {
  const isGrid = side.kind === 'spreadsheet' && Array.isArray(side.sheets)
  return isGrid ? { kind: 'spreadsheet', sheets: side.sheets } : null
}

// What a side held on disk when the app reformatted it: the change it is
// measured against, or a side brought back would report one nobody made.
function editOf(side: TabSide): Pick<TabSide, 'edited' | 'diskContent'> {
  if (side.edited !== true) return {}
  return { edited: true, diskContent: textOf(side.diskContent) ?? undefined }
}

const isSideLike = (held: unknown): held is TabSide =>
  typeof held === 'object' && held !== null && !Array.isArray(held)

// What a side holds: its text, its sheets, or null for neither.
function holdingOf(side: TabSide): Pick<TabSide, 'content' | 'kind' | 'sheets'> | null {
  const content = textOf(side.content)
  const grid = gridOf(side)
  if (content === null) return grid
  return { content, ...grid }
}

// A stored side, with only what a side is drawn and compared through.
// Null for what is none, or holds neither text nor sheets.
export function storedSide(held: unknown): TabSide | null {
  const holding = isSideLike(held) ? holdingOf(held) : null
  if (!isSideLike(held) || !holding) return null
  const path = textOf(held.path)
  return {
    path: path === '' ? null : path,
    name: textOf(held.name) ?? 'Untitled',
    ...editOf(held),
    ...holding
  }
}
