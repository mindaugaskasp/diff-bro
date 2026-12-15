const pad = (part: number): string => String(part).padStart(2, '0')

// Sortable and readable. Lexical order is chronological order, which is what
// lets rotation work off a plain directory listing.
export function backupName(moment: number): string {
  const date = new Date(moment)
  const day = `${String(date.getUTCFullYear())}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`
  const time = `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  return `diffbro-backup-${day}T${time}.json`
}
