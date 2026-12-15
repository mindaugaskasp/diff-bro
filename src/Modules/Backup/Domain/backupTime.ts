const STAMP = /^diffbro-backup-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})\.json$/

// When a backup was taken, by its name; null for a name that is not one of
// ours. This is the only gate a file name passes: a traversal does not match.
export function backupTime(name: string): number | null {
  const stamp = STAMP.exec(name)
  if (!stamp) return null
  const [year, month, day, hour, minute, second] = stamp.slice(1)
  const moment = Date.parse(`${[year, month, day].join('-')}T${[hour, minute, second].join(':')}Z`)
  return Number.isFinite(moment) ? moment : null
}
