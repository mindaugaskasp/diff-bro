import { isOpenLine } from './isOpenLine'
import type { Lines } from './isRunnableLine'
import { isContinuedLine } from './isContinuedLine'
import type { LineScan } from './LineScan'
import { pythonStatementEnd } from './pythonStatementEnd'
import { scanAt } from './scanAt'

type Scans = readonly LineScan[]

function isClosed(scan: LineScan): boolean {
  const isStatementEnd = scan.hasCode && (scan.lastChar === ';' || scan.lastChar === '}')
  return isStatementEnd && !isOpenLine(scan)
}

function phpStatementEnd(scans: Scans, line: number): number {
  let last = line
  while (last < scans.length - 1 && !isClosed(scanAt(scans, last))) last += 1
  return last
}

// Brackets are not counted: an unquoted URL glob like [1-3] is no reason to read on.
function curlCommandEnd(scans: Scans, line: number): number {
  let last = line
  while (last < scans.length - 1 && isContinuedLine(scanAt(scans, last))) last += 1
  return last
}

// The last line a press on a line runs.
export function statementEnd({ language, scans }: Lines, line: number): number {
  if (language === 'python') return pythonStatementEnd(scans, line)
  return language === 'php' ? phpStatementEnd(scans, line) : curlCommandEnd(scans, line)
}
