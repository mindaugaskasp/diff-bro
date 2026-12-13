import { type Ref, ref } from 'vue'
import { HISTORY_WIDTH, clampHistoryWidth, historyWidthOf } from '../../Modules/Snippets/renderer'
import { savePersisted } from '../../renderer/src/persist.js'
import { storedText } from './storedText'
import { type EdgeDragging, useEdgeDrag } from './useEdgeDrag'

const KEY = 'historyPanel'

// Drag-to-widen for the history panel, from its left edge, in the space
// it shares with the snippet.
export function useHistoryResize(
  space: () => number
): EdgeDragging & { width: Ref<number>; reset: () => void } {
  const width = ref(historyWidthOf(storedText(KEY)))
  const keep = (): void => {
    savePersisted(KEY, JSON.stringify({ width: width.value }))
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
