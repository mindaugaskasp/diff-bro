import type { EpochUnit } from './EpochUnit'
import type { LabelledText } from './LabelledText'
import { mediumDateTime } from './mediumDateTime'
import { relativeTime } from './relativeTime'

const WHOLE_NUMBER = /^-?\d{1,15}$/
const PER_SECOND = 1000

// An epoch read in a unit, three ways. Empty when the text is not a timestamp.
export function epochRows(
  text: string,
  unit: EpochUnit = 'seconds',
  now = Date.now()
): LabelledText[] {
  const digits = text.trim()
  if (!WHOLE_NUMBER.test(digits)) return []
  const date = new Date(unit === 'seconds' ? Number(digits) * PER_SECOND : Number(digits))
  if (Number.isNaN(date.getTime())) return []
  return [
    { key: 'ISO 8601', text: date.toISOString() },
    { key: 'Relative', text: relativeTime(date.getTime() - now) },
    { key: 'Local', text: mediumDateTime(date.getTime()) }
  ]
}
