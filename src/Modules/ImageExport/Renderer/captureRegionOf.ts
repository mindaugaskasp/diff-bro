import type { Rect } from '../Domain/Rect'
import type { CapturePage } from './CapturePage'
import { EDITOR_SELECTOR } from './editorSelector'
import { measureOf } from './measureOf'
import { regionNode } from './regionNode'

export interface CaptureRegion {
  readonly content: Rect
  // Where the scrolling part starts down the page.
  readonly editorY: number
}

function paneIn(node: unknown): unknown {
  const find: unknown =
    typeof node === 'object' && node !== null ? Reflect.get(node, 'querySelector') : undefined
  return typeof find === 'function' ? Reflect.apply(find, node, [EDITOR_SELECTOR]) : null
}

// A box in whole pixels, or null for what takes no room on screen.
function roomOf(node: unknown): Rect | null {
  const box = measureOf(node)
  if (!box || box.height === 0) return null
  return {
    x: Math.round(box.left),
    y: Math.round(box.top),
    width: Math.round(box.width),
    height: Math.round(box.height)
  }
}

// The column, and in it the scrolling part: the two boxes a joined
// picture is cut from. The scrolling part is whatever the viewer names,
// which is what lets any view be joined and not only an editor; the
// selector is for a viewer that names none.
export function captureRegionOf(asked: {
  viewport?: unknown
  page?: CapturePage | undefined
}): CaptureRegion | null {
  const node = regionNode(asked.page ?? document)
  const content = roomOf(node)
  const pane = roomOf(asked.viewport ?? paneIn(node))
  const isOnScreen = content !== null && content.width > 0
  return isOnScreen && pane ? { content, editorY: pane.y } : null
}
