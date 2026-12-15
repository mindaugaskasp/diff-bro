import type { EpochUnit } from './EpochUnit'
import { fromMilliseconds } from './fromMilliseconds'
import type { TimeZone } from './TimeZone'

export interface PickChoices {
  readonly unit?: EpochUnit
  // Whether the wall clock is read as UTC or as the machine's local time.
  readonly zone?: TimeZone
}

// A picker's wall clock, "2025-07-30T13:00" or with a space; '' when it is no date.
export function pickToEpoch(local: string, choices: PickChoices = {}): string {
  const wallClock = local.trim().replace(' ', 'T')
  if (wallClock === '') return ''
  const milliseconds = Date.parse(choices.zone === 'Local' ? wallClock : `${wallClock}Z`)
  if (Number.isNaN(milliseconds)) return ''
  return String(fromMilliseconds(milliseconds, choices.unit ?? 'seconds'))
}
