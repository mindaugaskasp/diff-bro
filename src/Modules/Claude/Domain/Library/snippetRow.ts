import type { Entry } from './Entry'
import { tagsOf } from './tagsOf'

// What a list shows of a snippet: never its contents.
export function snippetRow(entry: Entry): Readonly<Record<string, unknown>> {
  return {
    id: entry['id'],
    name: entry['name'],
    language: entry['language'] === 'auto' ? (entry['detected'] ?? null) : entry['language'],
    tags: tagsOf(entry),
    updatedAt: entry['updatedAt'] ?? entry['createdAt']
  }
}
