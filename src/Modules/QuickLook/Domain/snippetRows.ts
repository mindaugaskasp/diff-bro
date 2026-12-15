import type { QuickLookRow } from './QuickLookRow'

interface SnippetEntry {
  readonly id?: string | undefined
  readonly name: string
  readonly createdAt?: number | undefined
  readonly updatedAt?: number | undefined
  readonly tags?: readonly string[] | undefined
  readonly color?: string | null | undefined
  readonly ['favorite']?: boolean | undefined
  readonly language?: string | undefined
}

interface Library<TEntry> {
  // The language an entry shows as, worked out where it is stored as auto.
  languageOf: (entry: TEntry) => string
  isSecret: (entry: TEntry) => boolean
}

const editedAt = (entry: SnippetEntry): number => entry.updatedAt ?? entry.createdAt ?? 0

// The snippets of the library as rows, the newest first. A row carries
// the colour its snippet wears elsewhere, and nothing of its text.
export function snippetRows<TEntry extends SnippetEntry>(
  entries: readonly TEntry[],
  library: Library<TEntry>
): QuickLookRow[] {
  return entries
    .toSorted((first, second) => (second.createdAt ?? 0) - (first.createdAt ?? 0))
    .map((entry) => {
      const shown = library.languageOf(entry)
      return {
        kind: 'snippet',
        id: entry.id ?? '',
        name: entry.name,
        tags: entry.tags ?? [],
        isSecret: library.isSecret(entry),
        color: entry.color ?? null,
        isFavorite: entry.favorite === true,
        language: entry.language,
        // Blank, so that a search for "plain" does not find every one.
        lang: shown === 'plaintext' ? '' : shown,
        updatedAt: editedAt(entry)
      }
    })
}
