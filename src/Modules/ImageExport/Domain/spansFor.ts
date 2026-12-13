import { type SyntaxRole, roleOf } from './roleOf'

export interface CodeToken {
  readonly offset: number
  readonly type: string
}

export interface CodeSpan {
  readonly text: string
  readonly role: SyntaxRole
}

// One line as coloured runs. They are drawn as text and never as markup,
// and together they are always the whole line.
export function spansFor(line: unknown, tokens?: readonly CodeToken[] | null): CodeSpan[] {
  const text = typeof line === 'string' ? line : ''
  const spans = (tokens ?? []).flatMap((token, place, every) => {
    const start = Math.min(token.offset, text.length)
    const end = Math.min(every[place + 1]?.offset ?? text.length, text.length)
    return end > start ? [{ text: text.slice(start, end), role: roleOf(token.type) }] : []
  })
  return spans.length > 0 ? spans : [{ text, role: '' }]
}
