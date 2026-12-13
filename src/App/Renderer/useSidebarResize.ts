import { type Ref, ref } from 'vue'
import { clampSidebarWidth } from '../../Shared/Ui/clampSidebarWidth'
import { sidebarWidthOf } from '../../Shared/Ui/sidebarWidthOf'
import { savePersisted } from '../../renderer/src/persist.js'
import { storedText } from './storedText'
import { type EdgeDragging, useEdgeDrag } from './useEdgeDrag'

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
      savePersisted(KEY, JSON.stringify({ width: width.value }))
    }
  })
  return { width, ...dragging }
}
