// Import cycles that predate the guard, one key per cycle. A new cycle fails,
// and so does a listed one that is gone: delete its key, never add one.
export const KNOWN_CYCLES: readonly string[] = []
