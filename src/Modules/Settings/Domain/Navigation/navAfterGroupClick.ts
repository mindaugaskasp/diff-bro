import { groupOfPage } from './groupOfPage'
import type { SettingsGroup, SettingsNav } from './SettingsGroup'

// A press on a group: the unfolded one folds, the folded one of the page
// shown unfolds, and any other opens on its first page.
export function navAfterGroupClick(
  ...[groups, state, groupId]: [readonly SettingsGroup[], SettingsNav, string]
): SettingsNav {
  const first = groups.find((group) => group.id === groupId)?.pages[0]
  if (!first) return state
  if (state.open === groupId) return { ...state, open: null }
  const isOwnGroup = groupOfPage(groups, state.page) === groupId
  return { page: isOwnGroup ? state.page : first.id, open: groupId }
}
