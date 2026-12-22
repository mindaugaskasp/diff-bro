import type { ComparisonStore } from '../../../Modules/Comparison/renderer'
import type { SharingDesk } from '../../../Modules/Sharing/renderer'
import { copyText } from '../Clipboard/copyText'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSettingsStore } from '../Settings/useSettingsStore'

// The settings store, by what sharing reaches.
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
  },
  copyText
}
