import { ENTRY_LIMITS } from './entryLimits'
import type { SharedEntry } from './SharedEntry'

type Fields = Readonly<Record<string, unknown>>

const isTextUpTo = (given: unknown, max: number): boolean =>
  typeof given === 'string' && given.length <= max
const isTime = (given: unknown): boolean =>
  typeof given === 'number' && Number.isSafeInteger(given) && given > 0
const isRecord = (given: unknown): given is Fields => typeof given === 'object' && given !== null

function hasValidTags(tags: unknown): boolean {
  if (!Array.isArray(tags) || tags.length > ENTRY_LIMITS.tags) return false
  return tags.every((tag) => isTextUpTo(tag, ENTRY_LIMITS.tag))
}

function isSnippetBody(body: unknown): boolean {
  if (!isRecord(body)) return false
  const isSized = isTextUpTo(body['content'], ENTRY_LIMITS.content)
  return (
    isSized && isTextUpTo(body['language'], ENTRY_LIMITS.language) && hasValidTags(body['tags'])
  )
}

function hasNameAndDates(entry: Fields): boolean {
  const isNamed = isTextUpTo(entry['name'], ENTRY_LIMITS.name) && entry['name'] !== ''
  return isNamed && isTime(entry['createdAt']) && isTime(entry['expiresAt'])
}

// A snippet or a comparison with a name and its two dates, each part under its
// cap. Checked on what is sent and again on what a sealed file opened to.
export function isValidEntry(entry: unknown): entry is SharedEntry {
  if (!isRecord(entry) || !hasNameAndDates(entry)) return false
  if (entry['kind'] === 'snippet') return isSnippetBody(entry['snippet'])
  return entry['kind'] === 'diff' && isRecord(entry['snapshot'])
}
