import type { AnchorBox } from './AnchorBox'
import { clampMenu } from './clampMenu'

const ANCHOR_GAP = 4
const VIEW_MARGIN = 4

interface Placing {
  readonly anchor: AnchorBox
  readonly panel: { readonly w: number; readonly h: number }
  readonly view: { readonly w: number; readonly h: number }
}

// Where a popover opens: under its anchor, above it where there is no room
// under, and inside the window either way.
export function placeByAnchor({ anchor, panel, view }: Placing): { x: number; y: number } {
  const under = anchor.bottom + ANCHOR_GAP
  const hasRoomUnder = under + panel.h <= view.h - VIEW_MARGIN
  const y = hasRoomUnder ? under : anchor.top - ANCHOR_GAP - panel.h
  return clampMenu({ x: anchor.left, y, menu: panel, view })
}
