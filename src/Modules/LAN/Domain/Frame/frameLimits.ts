// Both lengths are checked against these before what they announce is buffered.
export const FRAME_LIMITS = { header: 8 * 1024, sealed: 25 * 1024 * 1024 } as const
