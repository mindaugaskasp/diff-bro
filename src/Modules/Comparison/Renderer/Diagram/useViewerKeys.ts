import { type Ref, onMounted } from 'vue'
import { useModalLayer } from '../../../../Shared/Ui/Dialog/useModalLayer'

// The diagram viewer is modal without DialogShell: it takes focus as it opens
// and is a layer of the window's modal stack for Escape, Tab and focus.
export function useViewerKeys(panel: Readonly<Ref<HTMLElement | null>>, close: () => void): void {
  useModalLayer({ panel, onEscape: close })
  onMounted(() => {
    panel.value?.focus()
  })
}
