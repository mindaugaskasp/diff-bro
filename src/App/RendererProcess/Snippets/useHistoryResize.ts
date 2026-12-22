import { type Ref, ref } from 'vue'
import {
  HISTORY_WIDTH,
  clampHistoryWidth,
  historyWidthOf
} from '../../../Modules/Snippets/renderer'
import { storeText } from '../Persistence/storeText'
import { storedText } from '../Persistence/storedText'
import { useEdgeDrag } from '../Sidebar/useEdgeDrag'
import type { EdgeDragging } from '../Sidebar/EdgeDragging'

const KEY = 'historyPanel'

// Drag-to-widen for the history panel, from its left edge, in the space
// it shares with the snippet.
export function useHistoryResize(
  space: () => number
): EdgeDragging & { width: Ref<number>; reset: () => void } {
  const width = ref(historyWidthOf(storedText(KEY)))
  const keep = (): void => {
    storeText(KEY, JSON.stringify({ width: width.value }))
  }
  const dragging = useEdgeDrag({
    width,
    widthAfter: (from, moved) => clampHistoryWidth(from - moved, space()),
    keep
  })
  return {
    width,
    ...dragging,
    reset: (): void => {
      width.value = clampHistoryWidth(HISTORY_WIDTH, space())
      keep()
    }
  }
}
