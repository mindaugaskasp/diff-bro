import { isContinuedLine } from './isContinuedLine'
import type { LineScan } from './LineScan'

// A line that does not end its statement: a bracket still open, or a continuation.
export function isOpenLine(scan: LineScan | undefined): boolean {
  return (scan?.depth ?? 0) > 0 || isContinuedLine(scan)
}
