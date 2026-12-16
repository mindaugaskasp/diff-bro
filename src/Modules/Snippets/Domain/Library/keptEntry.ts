import type { SnippetEntry } from './SnippetEntry'
import { validHistory } from '../History/validHistory'

type Fields = Readonly<Record<string, unknown>>

const TEXTS = ['id', 'aadSalt', 'language', 'detected', 'color', 'iv', 'data'] as const
const NUMBERS = ['createdAt', 'order'] as const

function shownName(name: unknown, untitled: string): string {
  if (typeof name === 'string') return name
  return typeof name === 'number' || typeof name === 'boolean' ? String(name) : untitled
}

const textsOf = (kept: unknown): string[] =>
  Array.isArray(kept) ? kept.filter((text) => typeof text === 'string') : []

// The fields a file may or may not hold, each kept only as what it should be.
function optionalFields(kept: Fields): Partial<SnippetEntry> {
  const texts = TEXTS.filter((name) => typeof kept[name] === 'string')
  const numbers = NUMBERS.filter((name) => typeof kept[name] === 'number')
  return {
    ...Object.fromEntries([...texts, ...numbers].map((name) => [name, kept[name]])),
    ...(Array.isArray(kept['vars']) ? { vars: textsOf(kept['vars']) } : {}),
    ...(typeof kept['favorite'] === 'boolean' ? { ['favorite']: kept['favorite'] } : {}),
    ...(kept['binding'] === 2 ? { binding: 2 as const } : {})
  }
}

// Never edited, an entry is dated by when it was made.
function editedAt(kept: Fields): Pick<SnippetEntry, 'updatedAt'> {
  const { updatedAt, createdAt } = kept
  const edited = Number.isFinite(updatedAt) ? updatedAt : createdAt
  return typeof edited === 'number' ? { updatedAt: edited } : {}
}

// An entry as the file held it, made safe for a row to read. Name and tags
// are not bound to the box, so a file someone edited by hand cannot throw a
// row's field access. Only a real `true` masks: a stray truthy must not mask
// a snippet, nor a missing field unmask one.
export function keptEntry(stored: unknown, untitled: string): SnippetEntry {
  const kept: Fields = typeof stored === 'object' && stored !== null ? { ...stored } : {}
  return {
    ...optionalFields(kept),
    ...editedAt(kept),
    name: shownName(kept['name'], untitled),
    ['secret']: kept['secret'] === true,
    tags: textsOf(kept['tags']),
    history: validHistory(kept['history'])
  }
}
