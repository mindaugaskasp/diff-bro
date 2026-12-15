import { type LocaleId, allMessages } from './allMessages.ts'
import { hasLocale } from './hasLocale.ts'

export function isLocale(id: unknown): id is LocaleId {
  return hasLocale(allMessages(), id)
}
