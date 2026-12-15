import { twoDigits } from './twoDigits'

const DAY_MS = 86_400_000
const THURSDAY = 4
const SUNDAY = 7

// Hand-written: one day-granular rule does not earn a date library. UTC, so DST cannot bite.
export function isoWeek(moment: Date): string {
  const day = new Date(Date.UTC(moment.getFullYear(), moment.getMonth(), moment.getDate()))
  const weekday = day.getUTCDay() === 0 ? SUNDAY : day.getUTCDay()
  day.setUTCDate(day.getUTCDate() + THURSDAY - weekday)
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((day.getTime() - yearStart) / DAY_MS + 1) / SUNDAY)
  return `${day.getUTCFullYear().toString()}-W${twoDigits(week)}`
}
