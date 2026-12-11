// In the machine's own locale and zone.
export function mediumDateTime(milliseconds: number): string {
  return new Date(milliseconds).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium'
  })
}
