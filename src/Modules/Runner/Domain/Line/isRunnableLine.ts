import { isContinuedLine } from './isContinuedLine'
import type { LineScan } from './LineScan'
import { scanAt } from './scanAt'
import type { Lines } from './Lines'

const PHP_OPEN_TAG = /^\s*<\?php\b/
const CURL_START = /^\s*curl(\.exe)?(\s|$)/

function isOwnStatement({ language, scans }: Lines, scan: LineScan, line: number): boolean {
  if (language === 'curl') {
    return CURL_START.test(scan.text) && !isContinuedLine(scanAt(scans, line - 1))
  }
  return !(language === 'php' && PHP_OPEN_TAG.test(scan.text))
}

// Whether a line gets a play button: it has code, and starts a statement of its own.
export function isRunnableLine(lines: Lines, line: number): boolean {
  const scan = scanAt(lines.scans, line)
  if (line < 1 || !scan.hasCode || scan.isStartingInside) return false
  return isOwnStatement(lines, scan, line)
}
