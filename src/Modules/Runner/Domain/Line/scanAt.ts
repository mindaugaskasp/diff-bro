import type { LineScan } from './LineScan'
import { NO_LINE } from './noLine'

// A line past either end of the text has nothing on it.
export function scanAt(scans: readonly LineScan[], line: number): LineScan {
  return scans[line] ?? NO_LINE
}
