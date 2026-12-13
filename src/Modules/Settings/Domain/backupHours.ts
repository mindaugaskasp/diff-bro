// The hours between two backups that are offered. Main keeps to the same
// range on its own, so a file edited by hand cannot widen it.
export const BACKUP_HOURS = [1, 3, 6, 12, 24] as const
