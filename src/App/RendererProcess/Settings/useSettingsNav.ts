import { type Ref, ref, watch } from 'vue'
import { navAfterGroupClick, navForPage, settingsGroups } from '../../../Modules/Settings/renderer'
import { isWindows } from '../../../Shared/Ui/Keyboard/isWindows'
import { useUiStore } from '../Window/useUiStore'

type SettingsNav = ReturnType<typeof navForPage>

export interface SettingsNavigation {
  readonly groups: ReturnType<typeof settingsGroups>
  readonly nav: Ref<SettingsNav>
  readonly showPage: (id: string) => void
  readonly toggleGroup: (id: string) => void
}

export function useSettingsNav(): SettingsNavigation {
  const shell = useUiStore()
  const groups = settingsGroups(isWindows)
  const nav = ref(navForPage(groups, shell.settingsTab))
  // The dialog stays mounted while open, so a page asked for from an open Settings must still land.
  watch(
    () => shell.settingsTab,
    (id) => {
      if (id !== null && id !== '') nav.value = navForPage(groups, id)
    }
  )
  const showPage = (id: string): void => {
    nav.value = navForPage(groups, id)
  }
  const toggleGroup = (id: string): void => {
    nav.value = navAfterGroupClick(groups, nav.value, id)
  }
  return { groups, nav, showPage, toggleGroup }
}
