import { isLooseNode } from './isLooseNode'

function looseRunAround(siblings: readonly ChildNode[], middle: number): ChildNode[] {
  const isLooseAt = (index: number): boolean => {
    const sibling = siblings[index]
    return sibling !== undefined && isLooseNode(sibling)
  }
  let first = middle
  let last = middle
  while (isLooseAt(first - 1)) first -= 1
  while (isLooseAt(last + 1)) last += 1
  return siblings.slice(first, last + 1)
}

// The loose run that reads as one paragraph becomes that paragraph, so it can be retagged.
function wrapLooseRun(root: Element, node: ChildNode): Element {
  const siblings = [...root.childNodes]
  const run = looseRunAround(siblings, siblings.indexOf(node))
  const paragraph = root.ownerDocument.createElement('p')
  paragraph.className = 'ji-p'
  root.insertBefore(paragraph, node)
  paragraph.append(...run)
  return paragraph
}

function topLevelNode(root: Element, range: Range): ChildNode | null {
  if (range.startContainer === root) return root.childNodes[range.startOffset] ?? root.lastChild
  return [...root.childNodes].find((child) => child.contains(range.startContainer)) ?? null
}

// The block that holds the caret: always a direct child of the root, which is
// what the reader walks.
export function blockAtCaret(root: Element, range: Range): Element | null {
  const top = topLevelNode(root, range)
  if (!top) return null
  if (isLooseNode(top)) return wrapLooseRun(root, top)
  return top instanceof Element ? top : null
}
