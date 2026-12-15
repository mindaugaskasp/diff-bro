import { indexableNames } from './indexableNames'

function entriesIn(parsed: unknown): unknown {
  return typeof parsed === 'object' && parsed !== null && 'entries' in parsed
    ? parsed.entries
    : null
}

// The names in the snippets store file as it sits on disk: the asking process
// runs before the app has a store to ask, and a name is plain text beside its
// ciphertext.
export function namesFrom(storeText: string | null): string[] {
  try {
    return indexableNames(entriesIn(JSON.parse(storeText ?? 'null')))
  } catch {
    return []
  }
}
