interface Spot {
  readonly node: Node
  readonly offset: number
}

const lengthOf = (node: Node): number => node.nodeValue?.length ?? 0

// Past the end is routine: the re-rendered text is shorter than what was typed.
function textSpotAt(root: Element, offset: number): Spot | null {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let seen = 0
  let last: Node | null = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (seen + lengthOf(node) >= offset) return { node, offset: offset - seen }
    seen += lengthOf(node)
    last = node
  }
  return last && { node: last, offset: lengthOf(last) }
}

// Puts the caret back at a character offset, as caretOffset counted it.
export function restoreCaret(root: Element | null, offset: number | null): void {
  if (!root || offset === null) return
  const spot = textSpotAt(root, offset)
  const selection = root.ownerDocument.defaultView?.getSelection()
  if (!spot || !selection) return
  const range = root.ownerDocument.createRange()
  range.setStart(spot.node, Math.min(spot.offset, lengthOf(spot.node)))
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
}
