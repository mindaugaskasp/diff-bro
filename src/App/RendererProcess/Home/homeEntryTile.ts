import { languageOf } from '../../../Modules/Snippets/renderer'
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

// A saved diff or a snippet as Home draws it, its icon by its format or language.
export function homeEntryTile<TKind extends HomeEntryKind>(
  kind: TKind,
  entry: HomeEntry
): HomeTile & { readonly kind: TKind } {
  const type = kind === 'snippet' ? languageOf(entry) : entry.format
  return {
    kind,
    id: entry.id ?? '',
    name: entry.name,
    hue: kind,
    icon: rowKind(type).icon,
    tags: entry.tags ?? []
  }
}
