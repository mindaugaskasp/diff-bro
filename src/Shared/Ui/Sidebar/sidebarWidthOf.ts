import { clampSidebarWidth } from './clampSidebarWidth'
import { SIDEBAR_WIDTH_RANGE } from './sidebarWidthRange'

// The width the sidebar was left at; a hand-edited file can neither widen
// it past the cap nor leave it a sliver.
export function sidebarWidthOf(stored: string | null): number {
  try {
    const kept: unknown = JSON.parse(stored ?? '{}')
    return clampSidebarWidth(
      typeof kept === 'object' && kept !== null ? Reflect.get(kept, 'width') : null
    )
  } catch {
    return SIDEBAR_WIDTH_RANGE.designed
  }
}
