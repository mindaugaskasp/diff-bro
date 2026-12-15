// The window between rolling backups, in hours: the range offered, and what an
// unreadable setting falls back to.
export const WINDOW_HOURS = { min: 1, max: 24, fallback: 6 } as const
