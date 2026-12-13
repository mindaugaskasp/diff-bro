import { groupOfPage } from './groupOfPage'
import type { SettingsGroup, SettingsNav } from './SettingsGroup'

const FIRST: SettingsNav = { page: 'appearance', open: 'general' }

// The dialog opened on a page: that page with its group unfolded, or the
// first page where it is not here.
export function navForPage(groups: readonly SettingsGroup[], pageId: unknown): SettingsNav {
  const open = groupOfPage(groups, pageId)
  return open !== null && typeof pageId === 'string' ? { page: pageId, open } : FIRST
}
