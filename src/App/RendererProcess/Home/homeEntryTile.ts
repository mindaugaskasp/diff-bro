import { rowTags } from '../../../Modules/Comparison/renderer'
import { languageOf, ownTags } from '../../../Modules/Snippets/renderer'
import { rowKind } from '../../../Shared/Ui/Row/rowKind'
import type { HomeEntryKind, HomeTile } from './HomeTile'

export interface HomeEntry {
  readonly id?: string
  readonly name: string
  readonly format?: string | null
  readonly language?: string
  readonly detected?: string
  readonly tags?: readonly string[]
}

// A saved diff or a snippet as Home draws it: its icon and word by its format
// or language, and the tags its panel row shows.
export function homeEntryTile<TKind extends HomeEntryKind>(
  kind: TKind,
  entry: HomeEntry
): HomeTile & { readonly kind: TKind; readonly formatKey: string } {
  const isSnippet = kind === 'snippet'
  const shape = rowKind(isSnippet ? languageOf(entry) : entry.format)
  return {
    kind,
    id: entry.id ?? '',
    name: entry.name,
    hue: kind,
    icon: shape.icon,
    formatKey: shape.labelKey,
    tags: isSnippet ? ownTags(entry) : rowTags(entry)
  }
}
