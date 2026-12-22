import type { Emphasis, Inline } from './Inline'
import { scanInline } from './scanInline'
import { groupOf } from '../../../../Shared/Kernel/groupOf'
import type { InlineToken } from './InlineToken'

const CODE = /^`([^`]+)`/
const LINK = /^\[([^\]]*)\]\(([^)\s]*)\)/
// Two markers before one, so bold is not taken for italic. Strikethrough is the
// node Jira's -text- gives, so both dialects cross out the same way.
const EMPHASES: readonly (readonly [RegExp, Emphasis])[] = [
  [/^\*\*(.+?)\*\*/, 'strong'],
  [/^__(.+?)__/, 'strong'],
  [/^\*(.+?)\*/, 'em'],
  [/^_(.+?)_/, 'em'],
  [/^~~(.+?)~~/, 'del']
]

function emphasisAt(rest: string): InlineToken | null {
  for (const [pattern, type] of EMPHASES) {
    const match = pattern.exec(rest)
    if (match) {
      return {
        length: match[0].length,
        node: { type, inlines: parseMarkdownInline(groupOf(match, 1)) }
      }
    }
  }
  return null
}

function tokenAt(text: string, cursor: number): InlineToken | null {
  const rest = text.slice(cursor)
  const code = CODE.exec(rest)
  if (code) return { length: code[0].length, node: { type: 'code', text: groupOf(code, 1) } }
  const link = LINK.exec(rest)
  if (!link) return emphasisAt(rest)
  return {
    length: link[0].length,
    node: { type: 'link', label: groupOf(link, 1), href: groupOf(link, 2) }
  }
}

export function parseMarkdownInline(text: string): Inline[] {
  return scanInline(text, tokenAt)
}
