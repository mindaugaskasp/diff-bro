import { LOG_FILE_NAME } from './logFileName'

export function isLogFileName(name: unknown): name is string {
  return (
    typeof name === 'string' &&
    name.startsWith(LOG_FILE_NAME.prefix) &&
    name.endsWith(LOG_FILE_NAME.suffix)
  )
}
