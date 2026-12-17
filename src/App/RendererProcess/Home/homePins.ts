import { type HomeEntry, homeEntryTile } from './homeEntryTile'
import { homeEntryWords } from './homeEntryWords'
import type { HomeEntryTile, HomeTile } from './HomeTile'
import { type HomeTool, homeToolTile } from './homeToolTile'
import { isHomeMatch } from './isHomeMatch'

const MAX_PINS = 6

interface Starred {
  readonly ['favorite']?: boolean
}

interface PinSources {
  readonly diffs: readonly (HomeEntry & Starred & { readonly from: string | null })[]
  readonly snippets: readonly (HomeEntry & Starred)[]
  readonly tools: readonly (HomeTool & { readonly isPinned: boolean })[]
  readonly query: string
  readonly translate: (key: string) => string
}

// What Home pins, six at most: starred diffs then starred snippets as rows,
// then pinned tools as tiles.
export function homePins(sources: PinSources): { rows: HomeEntryTile[]; tools: HomeTile[] } {
  const rows = [
    ...sources.diffs
      .filter((entry) => entry.favorite === true)
      .map((entry) => homeEntryTile(entry.from ? 'received' : 'diff', entry)),
    ...sources.snippets
      .filter((entry) => entry.favorite === true)
      .map((entry) => homeEntryTile('snippet', entry))
  ]
    .filter((tile) => isHomeMatch(homeEntryWords(tile, sources.translate), sources.query))
    .slice(0, MAX_PINS)
  const tools = sources.tools
    .filter((tool) => tool.isPinned)
    .map(homeToolTile)
    .filter((tile) => isHomeMatch([tile.name], sources.query))
    .slice(0, MAX_PINS - rows.length)
  return { rows, tools }
}
