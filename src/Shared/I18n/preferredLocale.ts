import type { LocaleId } from './allMessages.ts'
import { isLocale } from './isLocale.ts'
import { normalizeLocale } from './normalizeLocale.ts'

// Which locale to start in, by the same rule in both processes: what was chosen,
// then the system's tag (en-GB, lt-LT: rarely one that ships verbatim), then English.
export function preferredLocale(chosen: unknown, systemTag: unknown): LocaleId {
  return isLocale(chosen) ? chosen : normalizeLocale(systemTag)
}
