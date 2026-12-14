import { isOpenLine } from './isOpenLine'
import type { LineScan } from './LineScan'
import { scanAt } from './scanAt'

// The line a statement that starts here runs on to.
export function continuationEnd(scans: readonly LineScan[], from: number): number {
  let line = from
  while (line < scans.length - 1 && isOpenLine(scanAt(scans, line))) line += 1
  return line
}
