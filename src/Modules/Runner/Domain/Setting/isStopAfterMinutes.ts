import { STOP_AFTER_MINUTES } from './stopAfterMinutes'

export function isStopAfterMinutes(minutes: unknown): minutes is number {
  return (
    typeof minutes === 'number' &&
    Number.isInteger(minutes) &&
    minutes >= 0 &&
    minutes <= STOP_AFTER_MINUTES.max
  )
}
