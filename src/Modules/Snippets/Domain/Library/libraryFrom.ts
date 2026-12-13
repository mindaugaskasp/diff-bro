import { keptEntry } from './keptEntry'
import { keptRegistry } from './keptRegistry'
import type { SnippetEntry } from './SnippetEntry'
import type { TagRegistry } from '../Tag/TagRegistry'

type Fields = Readonly<Record<string, unknown>>

export interface KeptLibrary {
  readonly tags: TagRegistry
  readonly entries: SnippetEntry[]
}

const isRecord = (kept: unknown): kept is Fields => typeof kept === 'object' && kept !== null

// The legacy shape kept categories; a file that still has them is not read.
const isTruthy = (kept: unknown): boolean => Boolean(kept)

// The library in today's shape; a file in any other reads as empty. The
// fallback name comes in translated: nothing here reads the catalogue.
export function libraryFrom(stored: unknown, untitled: string): KeptLibrary {
  const kept = isRecord(stored) ? stored : {}
  const { tags, entries } = kept
  const isToday = isRecord(tags) && Array.isArray(entries) && !isTruthy(kept['categories'])
  if (!isToday) return { tags: {}, entries: [] }
  return {
    tags: keptRegistry(tags),
    entries: entries.map((entry: unknown) => keptEntry(entry, untitled))
  }
}
