import { twoDigits } from './twoDigits'

const DAY_MS = 86_400_000
const THURSDAY = 4
const SUNDAY = 7

// ISO-8601 week, written out and not pulled in: a date library would earn
// its audit for timezone arithmetic, and this is one rule at day
// granularity. A week belongs to the year of its Thursday, which is why 1
// January can land in the last week of the year before. In UTC, so a DST
// boundary cannot shorten a day out from under it.
export function isoWeek(moment: Date): string {
  const day = new Date(Date.UTC(moment.getFullYear(), moment.getMonth(), moment.getDate()))
  const weekday = day.getUTCDay() === 0 ? SUNDAY : day.getUTCDay()
  day.setUTCDate(day.getUTCDate() + THURSDAY - weekday)
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((day.getTime() - yearStart) / DAY_MS + 1) / SUNDAY)
  return `${day.getUTCFullYear().toString()}-W${twoDigits(week)}`
}
