import { clampNumber } from './clampNumber'
import { FILE_TYPE_LIMITS } from './fileTypeLimits'

// The limit of each kind of file, between one megabyte and its cap.
export function fileLimitsOf(stored: unknown): Record<string, number> {
  const stated = typeof stored === 'object' && stored !== null ? stored : {}
  return Object.fromEntries(
    Object.entries(FILE_TYPE_LIMITS).map(([type, limit]) => [
      type,
      clampNumber(Reflect.get(stated, type) ?? limit.default, limit.default, 1, limit.cap)
    ])
  )
}
