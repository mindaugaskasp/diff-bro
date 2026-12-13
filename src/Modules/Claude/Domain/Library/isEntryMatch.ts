import type { Entry } from './Entry'
import type { EntryFilter } from './EntryFilter'
import { tagsOf } from './tagsOf'

function nameOf(entry: Entry): string {
  const name = entry['name']
  return typeof name === 'string' || typeof name === 'number' ? String(name) : ''
}

export function isEntryMatch(entry: Entry, { query, tags }: EntryFilter): boolean {
  const hasName = nameOf(entry)
    .toLowerCase()
    .includes(query?.toLowerCase() ?? '')
  return hasName && (tags ?? []).every((tag) => tagsOf(entry).includes(tag))
}
