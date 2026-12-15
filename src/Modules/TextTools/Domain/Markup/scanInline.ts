import type { Inline } from './Inline'

export interface InlineToken {
  readonly length: number
  readonly node: Inline
}

export type TokenAt = (text: string, cursor: number) => InlineToken | null

// Offers each position to a dialect; what no token claims is plain text.
export function scanInline(text: string, tokenAt: TokenAt): Inline[] {
  const nodes: Inline[] = []
  let plainFrom = 0
  let cursor = 0
  while (cursor < text.length) {
    const token = tokenAt(text, cursor)
    if (token === null) {
      cursor += 1
      continue
    }
    if (cursor > plainFrom) nodes.push({ type: 'text', text: text.slice(plainFrom, cursor) })
    nodes.push(token.node)
    cursor += token.length
    plainFrom = cursor
  }
  if (cursor > plainFrom) nodes.push({ type: 'text', text: text.slice(plainFrom, cursor) })
  return nodes
}
