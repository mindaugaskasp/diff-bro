import { validHistory } from './validHistory'
import type { Version } from './Version'

type Fields = Readonly<Record<string, unknown>>

// An entry as the file held it, with the fields a row reads made safe. The
// rest is as it was: what the box is bound to is never touched.
type KeptEntry = Fields & {
  readonly name: string
  readonly ['secret']: boolean
  readonly tags: string[]
  readonly history: Version[]
}

export interface KeptLibrary {
  readonly tags: Fields
  readonly entries: KeptEntry[]
}

const isRecord = (kept: unknown): kept is Fields => typeof kept === 'object' && kept !== null

// The legacy shape kept categories; a file that still has them is not read.
const isTruthy = (kept: unknown): boolean => Boolean(kept)

function shownName(name: unknown, untitled: string): string {
  if (typeof name === 'string') return name
  return typeof name === 'number' || typeof name === 'boolean' ? String(name) : untitled
}

// Name and tags are not bound to the box, so a file someone edited by hand
// cannot throw a row's field access. Only a real `true` masks: a stray
// truthy must not mask a snippet, nor a missing field unmask one.
function keptEntry(stored: unknown, untitled: string): KeptEntry {
  const kept = isRecord(stored) ? stored : {}
  const { updatedAt, tags } = kept
  return {
    ...kept,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : kept['createdAt'],
    name: shownName(kept['name'], untitled),
    ['secret']: kept['secret'] === true,
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
    history: validHistory(kept['history'])
  }
}

// The library in today's shape; a file in any other reads as empty. The
// fallback name comes in translated: nothing here reads the catalogue.
export function libraryFrom(stored: unknown, untitled: string): KeptLibrary {
  const kept = isRecord(stored) ? stored : {}
  const { tags, entries } = kept
  const isToday = isRecord(tags) && Array.isArray(entries) && !isTruthy(kept['categories'])
  if (!isToday) return { tags: {}, entries: [] }
  return { tags, entries: entries.map((entry: unknown) => keptEntry(entry, untitled)) }
}
