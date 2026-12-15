interface Spot {
  readonly node: Text
  readonly offset: number
}

function textNodesIn(root: Element): Text[] {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const walked: Node[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) walked.push(node)
  return walked.filter((node) => node instanceof Text)
}

// Past the end is routine: the re-rendered text is shorter than what was typed.
function textSpotAt(root: Element, offset: number): Spot | null {
  let seen = 0
  let last: Text | null = null
  for (const node of textNodesIn(root)) {
    if (seen + node.length >= offset) return { node, offset: offset - seen }
    seen += node.length
    last = node
  }
  return last && { node: last, offset: last.length }
}

// Puts the caret back at a character offset, as caretOffset counted it.
export function restoreCaret(root: Element | null, offset: number | null): void {
  if (!root || offset === null) return
  const spot = textSpotAt(root, offset)
  const selection = root.ownerDocument.defaultView?.getSelection()
  if (!spot || !selection) return
  const range = root.ownerDocument.createRange()
  range.setStart(spot.node, Math.min(spot.offset, spot.node.length))
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
}
