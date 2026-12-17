import { MAX_TAG_DEPTH } from './maxTagDepth'
import { tagPath } from './tagPath'

function scopesOf(tags: readonly string[]): Set<string> {
  const scopes = new Set<string>()
  for (const tag of tags) {
    const parts = tagPath(tag).slice(0, MAX_TAG_DEPTH)
    for (const depth of parts.keys()) scopes.add(parts.slice(0, depth + 1).join('/'))
  }
  return scopes
}

// How many items sit under each `#` scope. An item counts once per scope,
// however many of its tags are nested under it.
export function scopeCounts(tagSets: readonly (readonly string[])[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const tags of tagSets) {
    for (const scope of scopesOf(tags)) counts.set(scope, (counts.get(scope) ?? 0) + 1)
  }
  return counts
}
