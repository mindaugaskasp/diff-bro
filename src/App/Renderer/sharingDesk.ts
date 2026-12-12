import type { SharingDesk } from '../../Modules/Sharing/renderer'
import { useDiffStore } from '../../renderer/src/stores/diffStore.js'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'

// The legacy stores, by what sharing reaches. Their own types are inferred
// from JavaScript, so each is named here as it is called.
interface Comparison {
  ['showSaveDialog']: boolean
  showNotice(text: string): void
  markSaved(): void
  restore(payload: object): void
}

interface Sidebar {
  setSidebarPanel(panel: string): void
  setSidebarCollapsed(isCollapsed: boolean): void
}

const comparison = (): Comparison => useDiffStore()
const sidebar = (): Sidebar => useSettingsStore()
// A getter of the legacy store, whose inferred type is not its contract.
const isTrue = (getter: 'canSave' | 'hasActive'): boolean =>
  Reflect.get(useDiffStore(), getter) === true

export const sharingDesk: SharingDesk = {
  showNotice: (text): void => {
    comparison().showNotice(text)
  },
  canSave: () => isTrue('canSave'),
  hasActive: () => isTrue('hasActive'),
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
