// Literal markup, parsed inertly, so a suite fails if the rendered shape drifts
// from what the readers expect.
export function rootOf(html: string): HTMLElement {
  const root = document.createElement('div')
  root.className = 'jira-rendered'
  root.append(...new DOMParser().parseFromString(html, 'text/html').body.childNodes)
  document.body.replaceChildren(root)
  return root
}

export function textIn(root: ParentNode, selector: string, index = 0): Node {
  const text = root.querySelectorAll(selector)[index]?.firstChild
  if (!text) throw new Error(`no text under ${selector}`)
  return text
}

export function selectIn(node: Node, start: number, end = start): void {
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

export function caretRange(): Range {
  const range = window.getSelection()?.getRangeAt(0)
  if (!range) throw new Error('nothing is selected')
  return range
}
