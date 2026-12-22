import { watch } from 'vue'
import { useMenuLook } from './useMenuLook'

// The native menu is built in main, which reads nothing of the window on its own.
export function useNativeMenuView(): void {
  const look = useMenuLook()
  watch(
    [(): boolean => look.value.isSidebarHidden, (): boolean => look.value.isDarkGround],
    ([isSidebarHidden, isDarkGround]) => {
      void window.api.noteMenuView({ isSidebarHidden, isDarkGround })
    },
    { immediate: true }
  )
}
