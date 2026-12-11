import { allMessages } from './allMessages.ts'
import { hasLocale } from './hasLocale.ts'

export function isLocale(id: unknown): id is string {
  return hasLocale(allMessages(), id)
}
