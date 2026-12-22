import { type ComputedRef, computed } from 'vue'
import { isDarkTheme } from '../../../Modules/Settings/renderer'
import { acceleratorLabel } from '../../../Shared/Kernel/acceleratorLabel'
import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import type { MenuLook } from './MenuLook'
import { useSettingsStore } from '../Settings/useSettingsStore'

export function useMenuLook(): ComputedRef<MenuLook> {
  const settings = useSettingsStore()
  return computed(() => ({
    isSidebarHidden: settings.sidebarCollapsed,
    isDarkGround: isDarkTheme(settings.theme),
    quickLookKeys: acceleratorLabel(settings.quickLookShortcut, isMac)
  }))
}
