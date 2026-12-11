// A day at most: past 2^31 ms a timer fires at once instead of never. Zero is no limit.
export const STOP_AFTER_MINUTES = { fallback: 2, max: 24 * 60 } as const
