import type { FormatOutcome } from './FormatOutcome'

interface Wrap {
  readonly tag: string
  readonly className?: string
  // A link carries its target in a title; a new one has none yet.
  readonly hasTitle?: boolean
}

const WRAPS: ReadonlyMap<string, Wrap> = new Map<string, Wrap>([
  ['bold', { tag: 'STRONG' }],
  ['italic', { tag: 'EM' }],
  ['strike', { tag: 'S' }],
  ['code', { tag: 'CODE', className: 'ji-mono' }],
  ['link', { tag: 'SPAN', className: 'ji-link', hasTitle: true }]
])

// Wraps what is selected in the action's element; a bare caret wraps nothing.
export function wrapSelection(id: string, root: Element, range: Range): FormatOutcome {
  const wrap = WRAPS.get(id)
  if (!wrap || range.collapsed) return 'declined'
  const element = root.ownerDocument.createElement(wrap.tag)
  element.append(range.extractContents())
  if (wrap.className !== undefined) element.className = wrap.className
  if (wrap.hasTitle === true) element.setAttribute('title', '')
  range.insertNode(element)
  return 'formatted'
}
