import { type Ref, onBeforeUnmount, onMounted } from 'vue'
import { trapTab } from '../../../../Shared/Ui/Dialog/trapTab'
import { useFocusReturn } from '../../../../Shared/Ui/Dialog/useFocusReturn'

// The diagram viewer is modal without DialogShell: it takes focus as it opens,
// keeps Tab inside, closes on Escape and hands focus back.
export function useViewerKeys(panel: Readonly<Ref<HTMLElement | null>>, close: () => void): void {
  useFocusReturn()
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
