import type { Align, Block } from '../../Domain/Markup/Block'
import type { Emphasis, Inline } from '../../Domain/Markup/Inline'
import { isLooseNode } from './isLooseNode'
import type { BulletEntry } from '../../Domain/Markup/BulletEntry'

const EMPHASES: ReadonlyMap<string, Emphasis> = new Map<string, Emphasis>([
  ['STRONG', 'strong'],
  ['EM', 'em'],
  ['U', 'ins'],
  ['S', 'del']
])
const ALIGNMENTS: ReadonlyMap<string, Align> = new Map<string, Align>([
  ['left', 'left'],
  ['center', 'center'],
  ['right', 'right']
])
const HEADING = /^H([1-6])$/
const NO_INLINE: ReadonlySet<string> = new Set(['BR', 'INPUT'])

function inlinesOf(parent: Node): Inline[] {
  return [...parent.childNodes].flatMap((child) => inlineOf(child) ?? [])
}

function elementInline(element: Element): Inline | null {
  const emphasis = EMPHASES.get(element.nodeName)
  if (emphasis) return { type: emphasis, inlines: inlinesOf(element) }
  if (element.nodeName === 'CODE') return { type: 'code', text: element.textContent }
  if (!element.classList.contains('ji-link')) return null
  return { type: 'link', label: element.textContent, href: element.getAttribute('title') ?? '' }
}

const textInline = (text: string): Inline | null => (text === '' ? null : { type: 'text', text })

// An element off the whitelist comes back as its text and nothing more, so what
// reached the DOM can never become markup (hard rule 8).
function inlineOf(child: Node): Inline | null {
  if (child instanceof Text) return textInline(child.data)
  if (!(child instanceof Element) || NO_INLINE.has(child.nodeName)) return null
  return elementInline(child) ?? textInline(child.textContent)
}

// A <br> is a break inside one block, so the children are cut into runs.
function paragraphLines(nodes: readonly Node[]): Inline[][] {
  const lines: Inline[][] = [[]]
  for (const child of nodes) {
    const node = child.nodeName === 'BR' ? null : inlineOf(child)
    if (child.nodeName === 'BR') lines.push([])
    if (node) lines.at(-1)?.push(node)
  }
  return lines.filter((line, index) => line.length > 0 || index === 0)
}

function entryOf(entry: Element): BulletEntry {
  const depth = Math.max(1, Number(entry.getAttribute('data-depth')) || 1)
  const box = entry.querySelector(':scope > input[type=checkbox]')
  if (!(box instanceof HTMLInputElement)) return { depth, inlines: inlinesOf(entry) }
  // The live property: the attribute is only the box's first state.
  return { depth, inlines: inlinesOf(entry), isTask: true, isChecked: box.checked }
}

const alignOf = (cell: HTMLElement): Align => ALIGNMENTS.get(cell.style.textAlign) ?? null

function tableBlock(table: Element): Block {
  const head = [...table.querySelectorAll('thead th')]
  const rows = [...table.querySelectorAll('tbody tr')].map((row) =>
    [...row.children].map(inlinesOf)
  )
  // Alignment belongs to a column, so it is read off whichever row exists.
  const columns = head.length > 0 ? head : [...table.querySelectorAll('tbody tr:first-child > *')]
  const align = columns.filter((cell) => cell instanceof HTMLElement).map(alignOf)
  return { type: 'table', align: align.some(Boolean) ? align : [], head: head.map(inlinesOf), rows }
}

function containerBlock(element: Element): Block {
  if (element.nodeName === 'PRE') return { type: 'code', code: element.textContent }
  if (element.nodeName === 'BLOCKQUOTE') {
    return {
      type: 'quote',
      children: domToBlocks(element.querySelector('.jira-rendered') ?? element)
    }
  }
  const table = element.querySelector('table')
  return table
    ? tableBlock(table)
    : { type: 'paragraph', lines: paragraphLines([...element.childNodes]) }
}

function blockOf(element: Element): Block {
  const level = HEADING.exec(element.nodeName)?.[1]
  if (level !== undefined)
    return { type: 'heading', level: Number(level), inlines: inlinesOf(element) }
  if (element.nodeName !== 'UL' && element.nodeName !== 'OL') return containerBlock(element)
  return {
    type: 'list',
    isOrdered: element.nodeName === 'OL',
    items: [...element.children].map(entryOf)
  }
}

const hasInk = (node: Node): boolean => node.nodeName === 'BR' || Boolean(node.textContent?.trim())

// Each block element on its own, and each run of loose nodes between them as one group.
function topLevelGroups(root: Element): (Element | Node[])[] {
  const groups: (Element | Node[])[] = []
  for (const node of root.childNodes) {
    const last = groups.at(-1)
    if (!isLooseNode(node)) groups.push(...(node instanceof Element ? [node] : []))
    else if (Array.isArray(last)) last.push(node)
    else groups.push([node])
  }
  return groups.filter((group) => !Array.isArray(group) || group.some(hasInk))
}

const isEmptyParagraph = (block: Block): boolean =>
  block.type === 'paragraph' && block.lines.every((line) => line.length === 0)

// The rendered view read back into the tree both parsers give: one renderer, one reader.
export function domToBlocks(root: Element | null): Block[] {
  if (!root) return []
  return topLevelGroups(root)
    .map((group): Block =>
      Array.isArray(group) ? { type: 'paragraph', lines: paragraphLines(group) } : blockOf(group)
    )
    .filter((block) => !isEmptyParagraph(block))
}
