function twoDigits(part: number): string {
  return String(part).padStart(2, '0')
}

// 2026-08-01 09:04, in the reader's own time.
export function minuteStamp(moment: Date): string {
  const day = `${String(moment.getFullYear())}-${twoDigits(moment.getMonth() + 1)}-${twoDigits(moment.getDate())}`
  return `${day} ${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`
}
