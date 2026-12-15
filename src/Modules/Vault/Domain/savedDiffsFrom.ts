import type { SavedDiff } from './SavedDiff'
import { shareRecords } from './shareRecords'

type Fields = Readonly<Record<string, unknown>>
// What the sealed box is bound to, and the box: a diff without these can
// never be opened.
type Sealed = Pick<SavedDiff, 'id' | 'createdAt' | 'expiresAt' | 'iv' | 'data'>

const isRecord = (kept: unknown): kept is Fields => typeof kept === 'object' && kept !== null

const isTime = (kept: unknown): boolean => typeof kept === 'number'

function isSealed(kept: Fields): kept is Fields & Sealed {
  const { id, createdAt, expiresAt, iv: nonce } = kept
  const isBox = typeof nonce === 'string' && typeof kept['data'] === 'string'
  return (
    typeof id === 'string' &&
    isTime(createdAt) &&
    (expiresAt === null || isTime(expiresAt)) &&
    isBox
  )
}

function textTags(kept: unknown): string[] {
  return Array.isArray(kept) ? kept.filter((tag) => typeof tag === 'string') : []
}

// A name that is not text is shown as text, as far as it has any.
function shownName(name: unknown, untitled: string): string {
  if (typeof name === 'string') return name
  if (Array.isArray(name)) return name.map((part) => shownName(part, '')).join(',')
  return typeof name === 'number' || typeof name === 'boolean' ? String(name) : untitled
}

// Name, tags, star, order and share records are not bound to the box, so a
// file someone edited is made safe to show without touching what opens. An
// order that is not a number reads as not arranged yet.
function savedDiffOf(kept: Fields & Sealed, untitled: string): SavedDiff {
  const { id, createdAt, expiresAt, from, order, format } = kept
  return {
    id,
    createdAt,
    expiresAt,
    iv: kept.iv,
    ['data']: kept.data,
    name: shownName(kept['name'], untitled),
    from: typeof from === 'string' ? from : null,
    order: typeof order === 'number' ? order : Number.NaN,
    format: typeof format === 'string' ? format : null,
    ['favorite']: kept['favorite'] === true,
    tags: textTags(kept['tags']),
    sharedTo: shareRecords(kept['sharedTo'])
  }
}

// The saved diffs a store file holds. A file that is not one holds none, and
// an entry that is not a sealed diff is passed over.
export function savedDiffsFrom(stored: unknown, untitled: string): SavedDiff[] {
  const entries: unknown = isRecord(stored) ? stored['entries'] : null
  if (!Array.isArray(entries)) return []
  return entries
    .filter(isRecord)
    .filter(isSealed)
    .map((kept) => savedDiffOf(kept, untitled))
}
