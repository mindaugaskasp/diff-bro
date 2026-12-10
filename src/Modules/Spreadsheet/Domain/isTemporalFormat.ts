import { formatKindOf } from './formatKindOf'

const TEMPORAL: readonly string[] = ['date', 'time', 'datetime']

export function isTemporalFormat(code: string): boolean {
  return TEMPORAL.includes(formatKindOf(code))
}
