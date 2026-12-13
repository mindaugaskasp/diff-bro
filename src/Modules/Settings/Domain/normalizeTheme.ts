import { isValidTheme } from './isValidTheme'
import { SYSTEM_THEME } from './systemTheme'

// The theme a stored name stands for: itself where it is known, System
// where it is not, so that an old file never leaves the app unstyled.
export function normalizeTheme(id: unknown): string {
  return isValidTheme(id) ? id : SYSTEM_THEME
}
