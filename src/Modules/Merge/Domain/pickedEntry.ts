import type { ConflictEntry } from './ConflictEntry'

// The row a window named, or null. Whatever is not an index into this list
// fails closed: an index is a window's only say in which file is written.
export function pickedEntry(
  entries: readonly ConflictEntry[],
  index: unknown
): ConflictEntry | null {
  const isIndex = typeof index === 'number' && Number.isInteger(index)
  return isIndex ? (entries[index] ?? null) : null
}
