import { normalizeKeyName } from './normalizeKeyName'

export function isSameKeyName(first: unknown, second: unknown): boolean {
  return normalizeKeyName(first).toLowerCase() === normalizeKeyName(second).toLowerCase()
}
