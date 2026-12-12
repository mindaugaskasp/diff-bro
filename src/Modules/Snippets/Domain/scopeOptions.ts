import { MAX_TAG_DEPTH } from './maxTagDepth'
import { tagPath } from './tagPath'

// What `#` in the search box offers: each tag and each of its parents,
// narrowed by what follows the `#`.
export function scopeOptions(tags: readonly string[], typed: string): string[] {
  const paths = new Set<string>()
  for (const tag of tags) {
    const parts = tagPath(tag).slice(0, MAX_TAG_DEPTH)
    for (const depth of parts.keys()) paths.add(parts.slice(0, depth + 1).join('/'))
  }
  const needle = typed.trim().toLowerCase()
  return [...paths].filter((path) => path.toLowerCase().includes(needle)).toSorted()
}
