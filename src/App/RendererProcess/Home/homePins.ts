import { hasMatchingTag } from '../../../Modules/Snippets/renderer'
import { homeEntryTile } from './homeEntryTile'
import { homeEntryWords } from './homeEntryWords'
import type { HomeEntryTile, HomeTile } from './HomeTile'
import { type HomeTool, homeToolTile } from './homeToolTile'
import { isHomeMatch } from './isHomeMatch'
import type { HomeEntry } from './HomeEntry'

const MAX_PINS = 6

interface Starred {
  readonly ['favorite']?: boolean
}

interface PinSources {
  readonly diffs: readonly (HomeEntry & Starred & { readonly from: string | null })[]
  readonly snippets: readonly (HomeEntry & Starred)[]
  readonly tools: readonly (HomeTool & { readonly isPinned: boolean })[]
  readonly query: string
  // The sidebar's # scope; none lists every tag.
  readonly tags: readonly string[]
  readonly translate: (key: string) => string
}

// What Home pins, six at most: starred diffs then starred snippets as rows, and
// pinned tools as tiles. A tool has no tag, so a # scope leaves the tools out.
export function homePins(sources: PinSources): { rows: HomeEntryTile[]; tools: HomeTile[] } {
  const isPinned = (entry: HomeEntry & Starred): boolean =>
    entry.favorite === true && hasMatchingTag(entry.tags, sources.tags)
  const rows = [
    ...sources.diffs
      .filter(isPinned)
      .map((entry) => homeEntryTile(entry.from ? 'received' : 'diff', entry)),
    ...sources.snippets.filter(isPinned).map((entry) => homeEntryTile('snippet', entry))
  ]
    .filter((tile) => isHomeMatch(homeEntryWords(tile, sources.translate), sources.query))
    .slice(0, MAX_PINS)
  const tools = sources.tools
    .filter((tool) => tool.isPinned && sources.tags.length === 0)
    .map(homeToolTile)
    .filter((tile) => isHomeMatch([tile.name], sources.query))
    .slice(0, MAX_PINS - rows.length)
  return { rows, tools }
}
