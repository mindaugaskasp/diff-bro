import type { DragTarget } from './DragPayload'

// A row's drag is two gestures at once, dropped in the pane to compare or on
// a sibling to reorder, so it allows both effects. One writer: with two,
// Chromium forced the drop effect to none and the drop never fired.
export function setRowDragPayload(
  ...[transfer, flavour, ids]: [DragTarget | null | undefined, string, readonly string[]]
): void {
  if (!transfer) return
  transfer.setData(flavour, JSON.stringify(ids))
  Object.assign(transfer, { effectAllowed: 'copyMove' })
}
