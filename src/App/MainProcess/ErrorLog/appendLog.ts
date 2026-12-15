import { app } from 'electron'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { LoggedFailure } from '../../../Modules/ErrorLog/index'
import { capLog } from './capLog'
import { dailyLogName } from './dailyLogName'
import { formatLogEntry } from './formatLogEntry'
import { logFolder } from './logFolder'
import { redactSensitive } from './redactSensitive'
import { staleLogFiles } from './staleLogFiles'

const MAX_DAY_BYTES = 512 * 1024
const KEEP_DAYS = 7

export interface LogRecord extends Partial<LoggedFailure> {
  readonly level?: string
}

function pruneOldLogs(folder: string): void {
  try {
    for (const name of staleLogFiles(readdirSync(folder), KEEP_DAYS)) unlinkSync(join(folder, name))
  } catch {
    // Retention is best-effort: the folder may vanish mid-run.
  }
}

function appendEntry(record: LogRecord): void {
  const folder = logFolder()
  mkdirSync(folder, { recursive: true })
  const file = join(folder, dailyLogName())
  const environment = {
    appVersion: app.getVersion(),
    platform: `${process.platform} ${process.arch}`
  }
  const entry = redactSensitive(formatLogEntry({ ...record, ...environment }), {
    homeDir: homedir()
  })
  const existing = existsSync(file) ? readFileSync(file, 'utf8') : ''
  writeFileSync(file, capLog(existing, entry, MAX_DAY_BYTES))
  pruneOldLogs(folder)
}

// Local only, and best-effort: a broken log path must never take the app down,
// nor throw into a crash handler.
export function appendLog(record: LogRecord): void {
  try {
    appendEntry(record)
  } catch {
    // Nothing is left to report a failure of the log to.
  }
}
