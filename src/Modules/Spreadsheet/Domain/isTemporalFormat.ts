import { formatKindOf } from './formatKindOf'

const TEMPORAL: readonly string[] = ['date', 'time', 'datetime']

// Whether a format's number is a date serial rather than an amount.
export function isTemporalFormat(code: string): boolean {
  return TEMPORAL.includes(formatKindOf(code))
}
