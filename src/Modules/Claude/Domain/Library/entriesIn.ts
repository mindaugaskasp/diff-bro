import type { Entry } from './Entry'

function parsedOr(text: string | null): unknown {
  try {
    return JSON.parse(text ?? '{}')
  } catch {
    return null
  }
}

function isEntry(found: unknown): found is Entry {
  return typeof found === 'object' && found !== null
}

// The entries of a store file, or none for one that is missing or cannot be read.
export function entriesIn(storeText: string | null): Entry[] {
  const store = parsedOr(storeText)
  const entries: unknown = isEntry(store) ? store['entries'] : null
  return Array.isArray(entries) ? entries.filter(isEntry) : []
}
