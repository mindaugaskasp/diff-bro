import { isOpenLine } from './isOpenLine'
import type { LineScan } from './LineScan'

// The line a statement that starts here runs on to.
export function continuationEnd(scans: readonly LineScan[], from: number): number {
  let line = from
  while (line < scans.length - 1 && isOpenLine(scans[line])) line += 1
  return line
}
