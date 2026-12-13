import { blockAtCaret } from './blockAtCaret'
import type { FormatOutcome } from './FormatOutcome'

type Retag = (root: Element, block: Element) => void

const HEADING_CLASS = 'ji-h'
const PARAGRAPH_CLASS = 'ji-p'

// The old children are carried over, so text survives a paragraph becoming a heading.
function retag(root: Element, block: Element, tag: string): Element {
  const next = root.ownerDocument.createElement(tag)
  next.className = tag === 'P' ? PARAGRAPH_CLASS : HEADING_CLASS
  next.append(...block.childNodes)
  block.replaceWith(next)
  return next
}

// The same level applied again takes it back off, as the source toolbar does.
const heading =
  (level: number): Retag =>
  (root, block) => {
    retag(root, block, block.nodeName === `H${String(level)}` ? 'P' : `H${String(level)}`)
  }

function quote(root: Element, block: Element): void {
  const wrap = root.ownerDocument.createElement('blockquote')
  wrap.className = 'ji-quote'
  const inner = root.ownerDocument.createElement('div')
  inner.className = 'jira-rendered'
  block.replaceWith(wrap)
  inner.append(block)
  wrap.append(inner)
}

function taskBox(root: Element): HTMLInputElement {
  const box = root.ownerDocument.createElement('input')
  box.type = 'checkbox'
  return box
}

const intoBullets =
  (tag: string, isTask: boolean): Retag =>
  (root, block) => {
    const holder = root.ownerDocument.createElement(tag)
    holder.className = isTask ? 'ji-list ji-tasks' : 'ji-list'
    const entry = root.ownerDocument.createElement('li')
    entry.dataset['depth'] = '1'
    if (isTask) entry.className = 'ji-task'
    entry.append(...(isTask ? [taskBox(root)] : []), ...block.childNodes)
    holder.append(entry)
    block.replaceWith(holder)
  }

const RETAGS: ReadonlyMap<string, Retag> = new Map<string, Retag>([
  ['h1', heading(1)],
  ['h2', heading(2)],
  ['h3', heading(3)],
  ['quote', quote],
  ['bullet', intoBullets('UL', false)],
  ['numbered', intoBullets('OL', false)],
  ['task', intoBullets('UL', true)]
])

// Moving a node out of its parent collapses the selection.
function putCaretBack(root: Element, node: Node, offset: number): void {
  if (node === root || !node.isConnected) return
  root.ownerDocument.defaultView?.getSelection()?.collapse(node, offset)
}

// Retags the block as the action asks, and leaves the caret where it was in the text.
export function retagBlock(id: string, root: Element, range: Range): FormatOutcome {
  const { startContainer: node, startOffset: offset } = range
  const edit = RETAGS.get(id)
  const block = edit ? blockAtCaret(root, range) : null
  if (!edit || !block) return 'declined'
  edit(root, block)
  putCaretBack(root, node, offset)
  return 'formatted'
}
