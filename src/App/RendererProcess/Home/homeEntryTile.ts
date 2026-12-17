import { rowTags } from '../../../Modules/Comparison/renderer'
import { languageOf, ownTags } from '../../../Modules/Snippets/renderer'
import { rowKind } from '../../../Shared/Ui/Row/rowKind'
import type { HomeEntryKind, HomeEntryTile } from './HomeTile'

export interface HomeEntry {
  readonly id?: string
  readonly name: string
  readonly format?: string | null
  readonly language?: string
  readonly detected?: string
  readonly tags?: readonly string[]
  readonly createdAt?: number
  readonly updatedAt?: number | undefined
}

const KIND_KEY = {
  diff: 'homePanel.kind.diff',
  received: 'homePanel.kind.received',
  snippet: 'homePanel.kind.snippet'
} as const

const changedAt = (entry: HomeEntry): number => entry.updatedAt ?? entry.createdAt ?? 0

// A saved diff or a snippet as Home draws it: its icon and word by its format
// or language, and the tags its panel row shows.
export function homeEntryTile(kind: HomeEntryKind, entry: HomeEntry): HomeEntryTile {
  const isSnippet = kind === 'snippet'
  const shape = rowKind(isSnippet ? languageOf(entry) : entry.format)
  return {
    kind,
    id: entry.id ?? '',
    name: entry.name,
    hue: kind,
    icon: shape.icon,
    kindKey: KIND_KEY[kind],
    formatKey: shape.labelKey,
    tags: isSnippet ? ownTags(entry) : rowTags(entry),
    at: changedAt(entry)
  }
}
