import type { PointerAt } from './PointerAt'
import type { Ref } from 'vue'

export interface EdgeDragging {
  readonly resizing: Ref<boolean>
  start: (pressed: PointerAt) => void
  drag: (moved: PointerAt) => void
  end: () => void
}
