// A week. A sealed file has no replay protection by design, so this ceiling
// is the replay window. Keep the window's MAX_KEEP_HOURS in step with it.
export const MAX_TTL_MS = 7 * 24 * 3600 * 1000
