import { provide } from 'vue'
import type { RowReorder } from './RowReorder'
import { ROW_REORDER_KEY } from './rowReorderKey'
import { useRowReorder } from './useRowReorder'

// A list that can be rearranged provides; its rows inject. Four handlers
// and an index down through props would double a row's surface for a
// gesture it does not own.
export function provideRowReorder(
  commit: (...moved: [string, number, number]) => void
): RowReorder {
  const reorder = useRowReorder({ commit })
  provide(ROW_REORDER_KEY, reorder)
  return reorder
}
