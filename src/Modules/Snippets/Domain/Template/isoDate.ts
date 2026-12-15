import { twoDigits } from './twoDigits'

// A local date as text that sorts: built from its parts, so it does not
// shift with the locale.
export function isoDate(moment: Date): string {
  const month = twoDigits(moment.getMonth() + 1)
  return `${moment.getFullYear().toString()}-${month}-${twoDigits(moment.getDate())}`
}
