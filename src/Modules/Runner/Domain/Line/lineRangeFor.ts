import { isRunnableLine } from './isRunnableLine'
import type { LineRange } from './LineRange'
import { linesOf } from './linesOf'
import { statementEnd } from './statementEnd'

// What a press on a line runs, or null when that line gets no button. Each curl
// command stands alone, so a press runs only its own; the others run what
// leads up to the line.
export function lineRangeFor(language: unknown, text: string, line: number): LineRange | null {
  const lines = linesOf(language, text)
  if (lines === null || !isRunnableLine(lines, line)) return null
  return { firstLine: lines.language === 'curl' ? line : 1, lastLine: statementEnd(lines, line) }
}
