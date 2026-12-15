import { type Ref, onBeforeUnmount, onMounted } from 'vue'
import { trapTab } from '../../../../Shared/Ui/Dialog/trapTab'

// The diagram viewer is modal without DialogShell: it takes focus as it opens,
// keeps Tab inside, and closes on Escape.
export function useViewerKeys(panel: Readonly<Ref<HTMLElement | null>>, close: () => void): void {
  const onKey = (pressed: KeyboardEvent): void => {
    if (pressed.key === 'Escape') close()
    else if (pressed.key === 'Tab' && panel.value) trapTab(pressed, panel.value)
  }
  onMounted(() => {
    panel.value?.focus()
    window.addEventListener('keydown', onKey)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey)
  })
}
