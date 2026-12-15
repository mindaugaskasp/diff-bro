import type { Block } from './Block'
import { MarkdownParser } from './MarkdownParser'

export function parseMarkdown(source: string | null | undefined): Block[] {
  return new MarkdownParser(source ?? '').parse()
}
