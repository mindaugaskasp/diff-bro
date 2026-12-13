import { onBeforeUnmount, onMounted } from 'vue'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSettingsStore } from '../Settings/useSettingsStore'

// Coming back to the window reads the compared files again and rolls the
// theme of the day over.
export function useWindowFocusRefresh(): void {
  const comparison = useDiffStore()
  const settings = useSettingsStore()
  const onFocus = (): void => {
    void comparison.refreshFromDisk()
    settings.resolveActiveTheme()
  }
  onMounted(() => {
    window.addEventListener('focus', onFocus)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('focus', onFocus)
  })
}
