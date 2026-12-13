import { type HomeEntry, homeEntryTile } from './homeEntryTile'
import type { HomeTile } from './HomeTile'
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
}

// What Home pins: starred diffs, then starred snippets, then pinned tools.
export function homePins(sources: PinSources): HomeTile[] {
  return [
    ...sources.diffs
      .filter((entry) => entry.favorite === true)
      .map((entry) => homeEntryTile(entry.from ? 'received' : 'diff', entry)),
    ...sources.snippets
      .filter((entry) => entry.favorite === true)
      .map((entry) => homeEntryTile('snippet', entry)),
    ...sources.tools.filter((tool) => tool.isPinned).map(homeToolTile)
  ]
    .filter((tile) => isHomeMatch(tile.name, sources.query))
    .slice(0, MAX_PINS)
}
