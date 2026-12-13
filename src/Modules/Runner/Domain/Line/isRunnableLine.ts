import type { Language } from '../Language/Language'
import { isContinuedLine } from './isContinuedLine'
import type { LineScan } from './LineScan'

const PHP_OPEN_TAG = /^\s*<\?php\b/
const CURL_START = /^\s*curl(\.exe)?(\s|$)/

export interface Lines {
  readonly language: Language
  readonly scans: readonly LineScan[]
}

function isOwnStatement({ language, scans }: Lines, line: number): boolean {
  const text = scans[line]?.text ?? ''
  if (language === 'curl') return CURL_START.test(text) && !isContinuedLine(scans[line - 1])
  return !(language === 'php' && PHP_OPEN_TAG.test(text))
}

// Whether a line gets a play button: it has code, and starts a statement of its own.
export function isRunnableLine(lines: Lines, line: number): boolean {
  const scan = line >= 1 ? lines.scans[line] : undefined
  if (!scan?.hasCode || scan.isStartingInside) return false
  return isOwnStatement(lines, line)
}
