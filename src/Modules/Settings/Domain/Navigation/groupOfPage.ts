import type { SettingsGroup } from './SettingsGroup'

export function groupOfPage(groups: readonly SettingsGroup[], pageId: unknown): string | null {
  return groups.find((group) => group.pages.some((page) => page.id === pageId))?.id ?? null
}
