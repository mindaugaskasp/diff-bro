import { inject } from 'vue'
import type { RowReorderPart } from './RowReorder'
import { ROW_REORDER_KEY } from './rowReorderKey'

// A row outside a list that reorders, in a test or the launcher, gets
// handlers that do nothing.
const INERT: RowReorderPart = {
  onDragStart: () => undefined,
  handlersFor: () => ({}),
  classFor: () => '',
  markerFor: () => '',
  onRowKey: () => undefined
}

export function injectRowReorder(): RowReorderPart {
  return inject(ROW_REORDER_KEY, INERT)
}
