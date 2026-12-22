import { SAMPLE_DRAG_TYPE } from './sampleDragType'
import type { DragTarget } from './DragTarget'

export function setSampleDragPayload(transfer: DragTarget): void {
  transfer.setData(SAMPLE_DRAG_TYPE, 'core')
  Object.assign(transfer, { effectAllowed: 'copy' })
}
