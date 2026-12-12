import { MERMAID_KEYWORDS } from './mermaidKeywords'
import { stripMermaidFence } from './stripMermaidFence'

const KEYWORD = new RegExp(`^(?:${MERMAID_KEYWORDS.join('|')})\\b`, 'u')

// The lines after a frontmatter block, where a text opens with one.
function bodyLines(lines: readonly string[]): string[] {
  const trimmed = lines.map((line) => line.trim())
  if (trimmed[0] !== '---') return trimmed
  const close = trimmed.indexOf('---', 1)
  return close === -1 ? [] : trimmed.slice(close + 1)
}

// Whether a text is Mermaid: its first real line, past frontmatter,
// directives and comments, opens with the keyword of a diagram.
export function isMermaid(text: unknown): boolean {
  const first = bodyLines(stripMermaidFence(text).split('\n')).find(
    (line) => line !== '' && !line.startsWith('%%')
  )
  return first !== undefined && KEYWORD.test(first)
}
