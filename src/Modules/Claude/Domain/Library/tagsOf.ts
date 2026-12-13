import type { Entry } from './Entry'

export function tagsOf(entry: Entry): unknown[] {
  const tags: unknown = entry['tags']
  return Array.isArray(tags) ? tags.map((tag: unknown) => tag) : []
}
