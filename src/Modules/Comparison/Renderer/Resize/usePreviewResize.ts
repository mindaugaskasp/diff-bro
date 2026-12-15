import { type Ref, getCurrentInstance, onBeforeUnmount, ref } from 'vue'
import type { Persistence } from '../../../../Shared/Ports/Persistence'
import { clampPreviewHeight } from '../../Domain/Resize/clampPreviewHeight'
import { PREVIEW_HEIGHT } from '../../Domain/Resize/previewHeight'
import { recordOf } from '../../Domain/Record/recordOf'

const KEPT_AS = 'mermaidPreview'

export interface PreviewResize {
  readonly height: Ref<number>
  readonly isResizing: Ref<boolean>
  start: (pointer: { readonly clientY: number; preventDefault?: () => void }) => void
  end: () => void
  reset: () => void
}

interface Follower {
  readonly drag: (pointer: PointerEvent) => void
  readonly end: () => void
}

// Starts or stops following the pointer until it is let go.
function followPointer(isFollowing: boolean, { drag, end }: Follower): void {
  if (isFollowing) {
    window.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', end)
    return
  }
  window.removeEventListener('pointermove', drag)
  window.removeEventListener('pointerup', end)
}

const keptHeight = (persistence: Persistence): number =>
  clampPreviewHeight(recordOf(persistence.restore(KEPT_AS))['height'] ?? PREVIEW_HEIGHT, Infinity)

// The height of a snippet's diagram preview, dragged from its top edge and
// kept between sessions. The space is the column it shares with the
// editor.
export function usePreviewResize(space: () => number, persistence: Persistence): PreviewResize {
  const height = ref(keptHeight(persistence))
  const isResizing = ref(false)
  let [from, startY] = [0, 0]
  const keep = (): void => {
    persistence.persist(KEPT_AS, { height: height.value })
  }
  const drag = (pointer: PointerEvent): void => {
    height.value = clampPreviewHeight(from - (pointer.clientY - startY), space())
  }
  const end = (): void => {
    if (!isResizing.value) return
    isResizing.value = false
    followPointer(false, { drag, end })
    keep()
  }
  const start: PreviewResize['start'] = (pointer) => {
    pointer.preventDefault?.()
    isResizing.value = true
    ;[from, startY] = [height.value, pointer.clientY]
    followPointer(true, { drag, end })
  }
  const reset = (): void => {
    height.value = clampPreviewHeight(PREVIEW_HEIGHT, space())
    keep()
  }
  if (getCurrentInstance()) onBeforeUnmount(end)
  return { height, isResizing, start, end, reset }
}
