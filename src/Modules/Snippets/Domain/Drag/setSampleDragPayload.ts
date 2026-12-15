import type { DragTarget } from './DragPayload'
import { SAMPLE_DRAG_TYPE } from './sampleDragType'

export function setSampleDragPayload(transfer: DragTarget): void {
  transfer.setData(SAMPLE_DRAG_TYPE, 'core')
  Object.assign(transfer, { effectAllowed: 'copy' })
}
