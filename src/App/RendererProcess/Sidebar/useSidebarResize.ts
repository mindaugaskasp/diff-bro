import { type Ref, ref } from 'vue'
import { clampSidebarWidth } from '../../../Shared/Ui/Sidebar/clampSidebarWidth'
import { sidebarWidthOf } from '../../../Shared/Ui/Sidebar/sidebarWidthOf'
import { storeText } from '../Persistence/storeText'
import { storedText } from '../Persistence/storedText'
import { useEdgeDrag } from './useEdgeDrag'
import type { EdgeDragging } from './EdgeDragging'

// Its own key rather than a corner of the settings, which are at their
// size cap.
const KEY = 'sidebar'

// Drag-to-widen for the sidebar, from its right edge.
export function useSidebarResize(): EdgeDragging & { width: Ref<number> } {
  const width = ref(sidebarWidthOf(storedText(KEY)))
  const dragging = useEdgeDrag({
    width,
    widthAfter: (from, moved) => clampSidebarWidth(from + moved),
    keep: (): void => {
      storeText(KEY, JSON.stringify({ width: width.value }))
    }
  })
  return { width, ...dragging }
}
