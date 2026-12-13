import { onBeforeUnmount, onMounted } from 'vue'
import { tabCycleAction } from './tabCycleAction'

// Ctrl+Tab lost its menu entry (#263), and with it its accelerator.
export function useTabCycleKeys(run: (action: 'tab-next' | 'tab-prev') => void): void {
  const onKey = (pressed: KeyboardEvent): void => {
    const action = tabCycleAction(pressed)
    if (!action) return
    pressed.preventDefault()
    pressed.stopPropagation()
    run(action)
  }
  onMounted(() => {
    window.addEventListener('keydown', onKey, true)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey, true)
  })
}
