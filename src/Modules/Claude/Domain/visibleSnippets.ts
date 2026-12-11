import type { Entry } from './Entry'

// A secret snippet is never visible to Claude, whatever the grant allows.
export function visibleSnippets(entries: readonly Entry[]): Entry[] {
  return entries.filter((entry) => entry['secret'] !== true)
}
