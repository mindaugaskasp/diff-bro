const twoDigits = (part: number): string => String(part).padStart(2, '0')

// A day by its local date.
export function localDay(day: Date): string {
  return [day.getFullYear(), twoDigits(day.getMonth() + 1), twoDigits(day.getDate())].join('-')
}
