import { SESSION_VERSION } from './sessionVersion'

// What no session looks like on disk: written when the last tab closes,
// so the next launch opens clean and not on a stale one.
export const EMPTY_ENVELOPE = JSON.stringify({ version: SESSION_VERSION })
