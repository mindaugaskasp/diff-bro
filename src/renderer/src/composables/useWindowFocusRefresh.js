import { onBeforeUnmount, onMounted } from 'vue'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'

// Refocus re-reads the compared files and rolls the daily theme over.
export function useWindowFocusRefresh() {
  const store = useDiffStore()
  const settings = useSettingsStore()
  const onFocus = () => {
    store.refreshFromDisk()
    settings.resolveActiveTheme()
  }
  onMounted(() => window.addEventListener('focus', onFocus))
  onBeforeUnmount(() => window.removeEventListener('focus', onFocus))
}
