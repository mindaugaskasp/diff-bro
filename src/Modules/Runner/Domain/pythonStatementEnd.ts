import { continuationEnd } from './continuationEnd'
import { isOpenLine } from './isOpenLine'
import type { LineScan } from './LineScan'

type Scans = readonly LineScan[]

function statementStart(scans: Scans, line: number): number {
  let start = line
  while (start > 1 && (scans[start]?.isStartingInside === true || isOpenLine(scans[start - 1]))) {
    start -= 1
  }
  return start
}

function nextCodeLine(scans: Scans, after: number): number | null {
  const found = scans.findIndex((scan, line) => line > after && scan.hasCode)
  return found === -1 ? null : found
}

function indentAt(scans: Scans, line: number): number {
  return scans[line]?.indent ?? 0
}

// A decorator runs with the definition under it.
function pastDecorators(scans: Scans, start: number, end: number): { head: number; last: number } {
  let head = start
  let last = end
  while (scans[head]?.text.trim().startsWith('@') === true) {
    const next = nextCodeLine(scans, last)
    if (next === null) break
    head = next
    last = continuationEnd(scans, next)
  }
  return { head, last }
}

// A block reaches as far as what sits deeper under the line that opens it.
export function pythonStatementEnd(scans: Scans, line: number): number {
  const decorated = pastDecorators(scans, statementStart(scans, line), continuationEnd(scans, line))
  const blockIndent = indentAt(scans, decorated.head)
  let { last } = decorated
  let next = nextCodeLine(scans, last)
  while (next !== null && indentAt(scans, next) > blockIndent) {
    last = continuationEnd(scans, next)
    next = nextCodeLine(scans, last)
  }
  return last
}
