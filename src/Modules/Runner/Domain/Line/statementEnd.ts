import { isOpenLine } from './isOpenLine'
import type { Lines } from './isRunnableLine'
import { isContinuedLine } from './isContinuedLine'
import type { LineScan } from './LineScan'
import { pythonStatementEnd } from './pythonStatementEnd'

type Scans = readonly LineScan[]

function isStatementEnd(scan: LineScan | undefined): boolean {
  return scan?.hasCode === true && (scan.lastChar === ';' || scan.lastChar === '}')
}

function phpStatementEnd(scans: Scans, line: number): number {
  let last = line
  while (last < scans.length - 1 && (isOpenLine(scans[last]) || !isStatementEnd(scans[last]))) {
    last += 1
  }
  return last
}

// Brackets are not counted: an unquoted URL glob like [1-3] is no reason to read on.
function curlCommandEnd(scans: Scans, line: number): number {
  let last = line
  while (last < scans.length - 1 && isContinuedLine(scans[last])) last += 1
  return last
}

// The last line a press on a line runs.
export function statementEnd({ language, scans }: Lines, line: number): number {
  if (language === 'python') return pythonStatementEnd(scans, line)
  return language === 'php' ? phpStatementEnd(scans, line) : curlCommandEnd(scans, line)
}
