import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { isSampleDrag } from '../../../Modules/Snippets/renderer'
import { dragKindOf } from './dragKindOf'
import { isInDiffRegion } from './isInDiffRegion'
import { routeDrop } from './routeDrop'
import type { useDiffStore } from '../Comparison/useDiffStore'
import type { WindowDrop } from './WindowDrop'

type DragKind = 'files' | 'snippet' | 'diff'
type Comparison = ReturnType<typeof useDiffStore>

interface DropHandlers {
  onDragEnter: (dragged: WindowDrop) => void
  onDragOver: (dragged: WindowDrop) => void
  onDragLeave: () => void
  onDragEnd: () => void
  onDrop: (dropped: WindowDrop) => Promise<void>
}

interface DragState {
  readonly depth: Ref<number>
  readonly isInWindow: Ref<boolean>
  readonly dragKind: Ref<DragKind>
  readonly isOverDiff: Ref<boolean>
}

const hasDroppablePayload = (dragged: WindowDrop): boolean =>
  Array.from(dragged.dataTransfer?.types ?? []).includes('Files') ||
  dragKindOf(dragged) !== 'files' ||
  isSampleDrag(dragged.dataTransfer)

const preventing =
  <TAnswer>(respond: (dragged: WindowDrop) => TAnswer) =>
  (dragged: WindowDrop): TAnswer => {
    dragged.preventDefault()
    return respond(dragged)
  }

// One object the window binds with v-on: five attributes were five chances
// to wire four, which is how dragend came to be missing.
const windowHandlersOf = (
  drops: DropHandlers
): Record<string, (dragged: WindowDrop) => unknown> => ({
  dragenter: preventing(drops.onDragEnter),
  dragover: preventing(drops.onDragOver),
  dragleave: drops.onDragLeave,
  dragend: drops.onDragEnd,
  drop: preventing(drops.onDrop)
})

const reset = (state: DragState): void => {
  Object.assign(state.depth, { value: 0 })
  Object.assign(state.isInWindow, { value: false })
  Object.assign(state.dragKind, { value: 'files' })
  Object.assign(state.isOverDiff, { value: false })
}

// Never gated on where it starts: a snippet drag starts in the sidebar, and
// a skipped enter unbalanced the count its leave decremented. Where the
// pointer is belongs to dragover, which fires with the element under it.
function enterHandlers(
  state: DragState,
  isSuppressed: Readonly<Ref<boolean>>
): Pick<DropHandlers, 'onDragEnter' | 'onDragOver'> {
  return {
    onDragEnter: (dragged): void => {
      if (!hasDroppablePayload(dragged) || isSuppressed.value) return
      Object.assign(state.depth, { value: state.depth.value + 1 })
      Object.assign(state.isInWindow, { value: true })
      Object.assign(state.dragKind, { value: dragKindOf(dragged) })
    },
    onDragOver: (dragged): void => {
      if (state.dragKind.value !== 'files') {
        Object.assign(state.isOverDiff, { value: isInDiffRegion(dragged) })
      }
    }
  }
}

// Escape cancels a drag: Chromium then fires dragend and nothing else.
function leaveHandlers(
  ...[state, comparison, isSuppressed]: [DragState, Comparison, Readonly<Ref<boolean>>]
): Pick<DropHandlers, 'onDragLeave' | 'onDragEnd' | 'onDrop'> {
  return {
    onDragLeave: (): void => {
      Object.assign(state.depth, { value: Math.max(0, state.depth.value - 1) })
      if (state.depth.value === 0) reset(state)
    },
    onDragEnd: (): void => {
      reset(state)
    },
    onDrop: async (dropped): Promise<void> => {
      reset(state)
      if (!isSuppressed.value) await routeDrop(dropped, comparison)
    }
  }
}

// The drop on the window. A depth count over enter and leave keeps child
// elements from flickering it; it stands down while a dialog takes its own
// drops.
export function useWindowFileDrop(
  comparison: Comparison,
  isSuppressed: Readonly<Ref<boolean>>
): DropHandlers & {
  active: ComputedRef<boolean>
  handlers: Record<string, (dragged: WindowDrop) => unknown>
  dragKind: Ref<DragKind>
  needsDiffRegion: ComputedRef<boolean>
} {
  const state: DragState = {
    depth: ref(0),
    isInWindow: ref(false),
    dragKind: ref<DragKind>('files'),
    isOverDiff: ref(false)
  }
  const needsDiffRegion = computed(() => state.dragKind.value !== 'files')
  const drops = {
    ...enterHandlers(state, isSuppressed),
    ...leaveHandlers(state, comparison, isSuppressed)
  }
  return {
    active: computed(
      () => state.isInWindow.value && (!needsDiffRegion.value || state.isOverDiff.value)
    ),
    handlers: windowHandlersOf(drops),
    ...drops,
    dragKind: state.dragKind,
    needsDiffRegion
  }
}
