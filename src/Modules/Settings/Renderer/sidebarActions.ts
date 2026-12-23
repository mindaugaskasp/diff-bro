import { sanitizeDocumentLayout } from '../Domain/DocumentLayout/sanitizeDocumentLayout'
import { sanitizeSidebarPanel } from '../Domain/SidebarPanel/sanitizeSidebarPanel'
import { clampTabColumnWidth } from '../Domain/TabPlacement/clampTabColumnWidth'
import { sanitizeTabPlacement } from '../Domain/TabPlacement/sanitizeTabPlacement'
import type { SettingsSelf, SidebarActions } from './SettingsStore'

export function sidebarActions(): SidebarActions & ThisType<SettingsSelf> {
  return {
    setSidebarCollapsed(isCollapsed): void {
      this.sidebarCollapsed = isCollapsed === true
      this.persist()
    },
    setSidebarPanel(id): void {
      if (typeof id !== 'string' || sanitizeSidebarPanel(id) !== id) return
      this.sidebarPanel = id
      this.persist()
    },
    setTabPlacement(placement): void {
      this.tabPlacement = sanitizeTabPlacement(placement)
      this.persist()
    },
    setDocumentLayout(layout): void {
      this.documentLayout = sanitizeDocumentLayout(layout)
      this.persist()
    },
    setTabColumnWidth(width): void {
      this.tabColumnWidth = clampTabColumnWidth(width)
      this.persist()
    }
  }
}
