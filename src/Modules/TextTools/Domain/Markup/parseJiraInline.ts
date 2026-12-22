import type { Emphasis, Inline } from './Inline'
import { scanInline } from './scanInline'
import { groupOf } from '../../../../Shared/Kernel/groupOf'
import type { InlineToken } from './InlineToken'

const EMPHASIS: ReadonlyMap<string, Emphasis> = new Map<string, Emphasis>([
  ['*', 'strong'],
  ['_', 'em'],
  ['+', 'ins'],
  ['-', 'del']
])
const WORD = /[A-Za-z0-9]/
const MONOSPACE = /^\{\{(.+?)\}\}/
const LINK = /^\[([^\]]+?)\]/

const isWordAt = (text: string, index: number): boolean => WORD.test(text.charAt(index))

const isSpaceEdged = (inner: string): boolean => inner.startsWith(' ') || inner.endsWith(' ')

function linkOf(inner: string): Inline {
  const pipe = inner.indexOf('|')
  if (pipe === -1) return { type: 'link', label: inner, href: inner }
  return { type: 'link', label: inner.slice(0, pipe), href: inner.slice(pipe + 1) }
}

// Where emphasis closes: at the same marker, not glued to a word, around text
// that is not empty and has no space at either edge. -1 when it never does.
function closeOf(text: string, open: number): number {
  const marker = text.charAt(open)
  let close = text.indexOf(marker, open + 1)
  while (close !== -1) {
    const inner = text.slice(open + 1, close)
    if (!isWordAt(text, close + 1) && inner !== '' && !isSpaceEdged(inner)) return close
    close = text.indexOf(marker, close + 1)
  }
  return -1
}

function emphasisAt(text: string, cursor: number): InlineToken | null {
  const type = EMPHASIS.get(text.charAt(cursor))
  if (type === undefined || isWordAt(text, cursor - 1)) return null
  const close = closeOf(text, cursor)
  if (close === -1) return null
  return {
    length: close - cursor + 1,
    node: { type, inlines: parseJiraInline(text.slice(cursor + 1, close)) }
  }
}

function tokenAt(text: string, cursor: number): InlineToken | null {
  const rest = text.slice(cursor)
  const monospace = MONOSPACE.exec(rest)
  if (monospace) {
    return { length: monospace[0].length, node: { type: 'code', text: groupOf(monospace, 1) } }
  }
  const link = LINK.exec(rest)
  if (link) return { length: link[0].length, node: linkOf(groupOf(link, 1)) }
  return emphasisAt(text, cursor)
}

export function parseJiraInline(text: string): Inline[] {
  return scanInline(text, tokenAt)
}
