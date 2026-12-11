const MINUTE_MS = 60_000

// How long a staged file may sit on disk. For a snippet that is plaintext
// outside the vault, so the window is bounded here and nowhere else.
export const STAGE_TTL_MS = 30 * MINUTE_MS
