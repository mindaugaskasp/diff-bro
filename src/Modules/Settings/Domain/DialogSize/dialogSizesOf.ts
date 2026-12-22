import { sanitizeSize } from './sanitizeSize'
import type { DialogSize } from './DialogSize'

// The sizes dialogs were left at, by the name of each; one that is no
// size is left out.
export function dialogSizesOf(stored: unknown): Record<string, DialogSize> {
  if (typeof stored !== 'object' || stored === null) return {}
  return Object.fromEntries(
    Object.entries(stored).flatMap(([name, stated]) => {
      const size = sanitizeSize(stated)
      return size ? [[name, size]] : []
    })
  )
}
