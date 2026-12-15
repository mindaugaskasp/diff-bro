import { clockTime } from '../Template/clockTime'
import { isoDate } from '../Template/isoDate'

// The name of a snippet saved without one, stamped with the local minute so
// a library of quick captures stays tellable apart.
export function untitledName(now: Date = new Date()): string {
  return `Untitled ${isoDate(now)} ${clockTime(now)}`
}
