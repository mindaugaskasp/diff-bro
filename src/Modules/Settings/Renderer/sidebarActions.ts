import { sanitizeSidebarPanel } from '../Domain/SidebarPanel/sanitizeSidebarPanel'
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
    }
  }
}
