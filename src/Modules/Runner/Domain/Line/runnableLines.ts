import { isRunnableLine } from './isRunnableLine'
import { linesOf } from './linesOf'

// The 1-based lines that get a play button.
export function runnableLines(language: unknown, text: string): Set<number> {
  const lines = linesOf(language, text)
  if (lines === null) return new Set()
  const numbers = lines.scans.map((_scan, line) => line)
  return new Set(numbers.filter((line) => isRunnableLine(lines, line)))
}
