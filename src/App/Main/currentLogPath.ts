import { join } from 'node:path'
import { dailyLogName } from './dailyLogName'
import { logFolder } from './logFolder'

export function currentLogPath(): string {
  return join(logFolder(), dailyLogName())
}
