import type { LineScan } from './LineScan'

// A line whose statement goes on below it: an open string or comment, or a
// backslash at its end.
export function isContinuedLine(scan: LineScan): boolean {
  return scan.isOpenAtEnd || scan.text.trimEnd().endsWith('\\')
}
