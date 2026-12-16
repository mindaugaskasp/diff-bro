import { type Ref, ref, watch } from 'vue'
import { pageToShow, settingsGroups } from '../../../Modules/Settings/renderer'
import { isWindows } from '../../../Shared/Ui/Keyboard/isWindows'
import { useUiStore } from '../Window/useUiStore'

export interface SettingsNavigation {
  readonly groups: ReturnType<typeof settingsGroups>
  readonly page: Ref<string>
  readonly showPage: (id: string) => void
}

export function useSettingsNav(): SettingsNavigation {
  const shell = useUiStore()
  const groups = settingsGroups(isWindows)
  const page = ref(pageToShow(groups, shell.settingsTab))
  // The dialog stays mounted while open, so a page asked for from an open Settings must still land.
  watch(
    () => shell.settingsTab,
    (id) => {
      if (id !== null && id !== '') page.value = pageToShow(groups, id)
    }
  )
  const showPage = (id: string): void => {
    page.value = pageToShow(groups, id)
  }
  return { groups, page, showPage }
}
