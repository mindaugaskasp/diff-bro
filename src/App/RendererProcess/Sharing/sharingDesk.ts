import type { ComparisonStore } from '../../../Modules/Comparison/renderer'
import type { SharingDesk } from '../../../Modules/Sharing/renderer'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSettingsStore } from '../Settings/useSettingsStore'

// The legacy stores, by what sharing reaches. Their own types are inferred
// from JavaScript, so each is named here as it is called.
interface Sidebar {
  setSidebarPanel(panel: string): void
  setSidebarCollapsed(isCollapsed: boolean): void
}

const comparison = (): ComparisonStore => useDiffStore()
const sidebar = (): Sidebar => useSettingsStore()

export const sharingDesk: SharingDesk = {
  showNotice: (text): void => {
    comparison().showNotice(text)
  },
  canSave: () => comparison().canSave(),
  hasActive: () => comparison().hasActive(),
  openSaveDialog: (): void => {
    comparison().showSaveDialog = true
  },
  markSaved: (): void => {
    comparison().markSaved()
  },
  restore: (payload): void => {
    comparison().restore(payload)
  },
  openKeysPanel: (): void => {
    sidebar().setSidebarPanel('keys')
    sidebar().setSidebarCollapsed(false)
  }
}
