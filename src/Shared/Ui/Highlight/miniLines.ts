import { miniSpans } from './miniSpans'
import type { MiniSpan } from './MiniSpan'

// Each line stands alone, so an unclosed string cannot bleed into the next.
export function miniLines(text: string, language: string | null | undefined): MiniSpan[][] {
  return text.split('\n').map((line) => miniSpans(line, language))
}
