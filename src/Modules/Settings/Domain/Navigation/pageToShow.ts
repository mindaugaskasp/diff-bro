import { groupOfPage } from './groupOfPage'
import type { SettingsGroup } from './SettingsGroup'

const FIRST = 'appearance'

// The page the dialog opens on: the one asked for, or the first where it is not here.
export function pageToShow(groups: readonly SettingsGroup[], pageId: unknown): string {
  return groupOfPage(groups, pageId) !== null && typeof pageId === 'string' ? pageId : FIRST
}
