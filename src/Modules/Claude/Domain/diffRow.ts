import type { Entry } from './Entry'
import { tagsOf } from './tagsOf'

// What a list shows of a saved comparison: never its two sides.
export function diffRow(entry: Entry): Readonly<Record<string, unknown>> {
  return {
    id: entry['id'],
    name: entry['name'],
    format: entry['format'] ?? null,
    tags: tagsOf(entry),
    createdAt: entry['createdAt'],
    expiresAt: entry['expiresAt']
  }
}
