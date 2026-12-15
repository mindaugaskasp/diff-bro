import type { LineRange } from './LineRange'
import { lineRangeFor } from './lineRangeFor'

export interface LineCode extends LineRange {
  readonly code: string
}

export function codeForLine(language: unknown, text: string, line: number): LineCode | null {
  const range = lineRangeFor(language, text, line)
  if (range === null) return null
  const code = text
    .split('\n')
    .slice(range.firstLine - 1, range.lastLine)
    .join('\n')
  return { code, ...range }
}
