import type { LineScan } from './LineScan'

// A line whose statement goes on below it: an open string or comment, or a
// backslash at its end.
export function isContinuedLine(scan: LineScan | undefined): boolean {
  if (!scan) return false
  return scan.isOpenAtEnd || scan.text.trimEnd().endsWith('\\')
}
