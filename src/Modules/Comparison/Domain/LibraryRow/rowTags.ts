import { recordOf } from '../Record/recordOf'

// The tags a saved row shows: its own, without the one that only says it
// was imported, which the section it sits in says already.
export function rowTags(entry: unknown): string[] {
  const { tags } = recordOf(entry)
  const own: unknown[] = Array.isArray(tags) ? tags : []
  return own.filter((tag) => typeof tag === 'string').filter((tag) => tag !== 'imported')
}
