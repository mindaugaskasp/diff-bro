import { existsSync, readFileSync } from 'node:fs'
import type { CurrentLog } from '../../../Modules/ErrorLog/index'
import { currentLogPath } from './currentLogPath'

// A tail, so a big day does not flood the report dialog or the clipboard.
const TAIL_BYTES = 64 * 1024

// The day's log, or nothing where there is none or it cannot be read.
export function currentLog(): CurrentLog {
  const path = currentLogPath()
  try {
    const content = existsSync(path) ? readFileSync(path, 'utf8') : ''
    return { path, content: content.slice(-TAIL_BYTES) }
  } catch {
    return { path, content: '' }
  }
}
