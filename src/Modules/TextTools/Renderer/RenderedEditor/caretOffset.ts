import { rangeIn } from './rangeIn'

// The caret as a character offset. A re-render replaces every node, so a node
// and an offset into it point at something detached. Null when the caret is not
// inside the root.
export function caretOffset(root: Element | null): number | null {
  const range = root && rangeIn(root)
  if (!root || !range) return null
  const upToCaret = range.cloneRange()
  upToCaret.selectNodeContents(root)
  upToCaret.setEnd(range.startContainer, range.startOffset)
  return upToCaret.toString().length
}
