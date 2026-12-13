const NAMED: ReadonlyMap<number, string> = new Map([
  [1, 'backupSettings.everyHour'],
  [24, 'backupSettings.everyDay']
])

// The catalogue key for one step of "at most once every …".
export function backupHoursKey(hours: number): string {
  return NAMED.get(hours) ?? 'backupSettings.everyHours'
}
