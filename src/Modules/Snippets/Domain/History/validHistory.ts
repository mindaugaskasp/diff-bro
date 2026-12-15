import { MAX_SNIPPET_HISTORY } from './maxSnippetHistory'
import type { Version } from './Version'

function isVersion(kept: unknown): kept is Version {
  if (typeof kept !== 'object' || kept === null) return false
  const savedAt: unknown = Reflect.get(kept, 'savedAt')
  const nonce: unknown = Reflect.get(kept, 'iv')
  const box: unknown = Reflect.get(kept, 'data')
  return Number.isFinite(savedAt) && typeof nonce === 'string' && typeof box === 'string'
}

// A history as a file holds it: anything but a capped list of well-formed
// versions collapses to what is valid.
export function validHistory(kept: unknown): Version[] {
  return Array.isArray(kept) ? kept.filter(isVersion).slice(-MAX_SNIPPET_HISTORY) : []
}
