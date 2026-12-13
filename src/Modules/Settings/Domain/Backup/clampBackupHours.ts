const DEFAULT_HOURS = 6
const MIN_HOURS = 1
const MAX_HOURS = 24

export function clampBackupHours(hours: unknown): number {
  const stated = Number(hours)
  if (!Number.isFinite(stated)) return DEFAULT_HOURS
  return Math.min(Math.max(Math.round(stated), MIN_HOURS), MAX_HOURS)
}
