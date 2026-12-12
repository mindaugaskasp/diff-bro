// A time of day as this computer writes one, to the minute.
export function clockTime(when: number): string {
  return new Date(when).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
