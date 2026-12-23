import type { TabPlacement } from './TabPlacement'
import { TAB_PLACEMENTS } from './tabPlacements'

// The strip across the top where the file names no placement the app has.
export function sanitizeTabPlacement(stated: unknown): TabPlacement {
  return TAB_PLACEMENTS.find((placement) => placement === stated) ?? 'top'
}
