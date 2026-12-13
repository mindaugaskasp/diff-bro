import { existsSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { isLogFileName } from './isLogFileName'
import { logFolder } from './logFolder'

// The log files go; anything else the person keeps in the folder stays.
export function clearLogs(): void {
  try {
    const folder = logFolder()
    if (!existsSync(folder)) return
    for (const name of readdirSync(folder).filter(isLogFileName)) unlinkSync(join(folder, name))
  } catch {
    // Best-effort, like the log itself.
  }
}
