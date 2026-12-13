import { formatBodyOf } from './formatBodyOf'

export type FormatKind = 'date' | 'time' | 'datetime' | 'percent' | 'other'

function temporalKindOf(hasDate: boolean, hasTime: boolean): FormatKind | null {
  if (hasDate && hasTime) return 'datetime'
  if (hasDate) return 'date'
  return hasTime ? 'time' : null
}

export function formatKindOf(code: string): FormatKind {
  if (!code || code === 'General') return 'other'
  const body = formatBodyOf(code)
  const hasDate = /[yd]/i.test(body)
  const hasTime = /\[[hms]+\]/i.test(code) || /[hs]/i.test(body)
  return temporalKindOf(hasDate, hasTime) ?? (body.includes('%') ? 'percent' : 'other')
}
