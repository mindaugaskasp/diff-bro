import { type Ref, computed, ref } from 'vue'
import { reorderDrops } from './reorderDrops'
import { rowKeyMover } from './rowKeyMover'
import type { RowReorder } from './RowReorder'
import type { DropHalf } from './DropHalf'
import type { ReorderRow } from './ReorderRow'

// The drop line, and the row being carried: the rest of the list dims
// against it.
const rowClasses = (half: DropHalf | '', isDragging: boolean): string =>
  [half && `drop-${half}`, isDragging && 'is-dragging'].filter(Boolean).join(' ')

// Dragging a sidebar row onto another rearranges it. The state between
// events, the group the drag began in and the half of the row under the
// pointer, is what four lists share.
type Commit = (...moved: [string, number, number]) => void

export function useRowReorder({ commit }: { readonly commit: Commit }): RowReorder {
  const source: Ref<ReorderRow | null> = ref(null)
  const target: Ref<(ReorderRow & { half: DropHalf }) | null> = ref(null)
  const drops = reorderDrops({ source, target, commit })
  const markerFor = (group: string, index: number): DropHalf | '' =>
    target.value?.group === group && target.value.index === index && source.value?.index !== index
      ? target.value.half
      : ''
  const isSource = (group: string, index: number): boolean =>
    source.value?.group === group && source.value.index === index
  return {
    ...drops,
    markerFor,
    isReordering: computed(() => source.value !== null),
    handlersFor: (group, index) => ({
      dragover: (moved): void => {
        drops.onDragOver(moved, { group, index })
      },
      drop: (moved): void => {
        drops.onDrop(moved, { group, index })
      },
      dragend: drops.onDragEnd
    }),
    classFor: (group, index) => rowClasses(markerFor(group, index), isSource(group, index)),
    onRowKey: rowKeyMover(commit)
  }
}
