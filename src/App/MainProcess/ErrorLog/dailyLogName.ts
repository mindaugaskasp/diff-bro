import { LOG_FILE_NAME } from './logFileName'

const twoDigits = (part: number): string => String(part).padStart(2, '0')

// The day's log file, by its local date.
export function dailyLogName(date = new Date()): string {
  const day = [
    String(date.getFullYear()),
    twoDigits(date.getMonth() + 1),
    twoDigits(date.getDate())
  ].join('-')
  return `${LOG_FILE_NAME.prefix}${day}${LOG_FILE_NAME.suffix}`
}
