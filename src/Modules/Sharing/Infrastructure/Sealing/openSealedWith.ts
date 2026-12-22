import type { Opened } from './Opened'
import { type TrustedSigner, openSealed } from './openSealed'
import type { Reader } from './Reader'

// Retired keys still open, never sign or seal: a rotation must not orphan unopened diffs.
export function openSealedWith(
  ...[file, identities, trusted, now = Date.now()]: [
    unknown,
    readonly Reader[] | null | undefined,
    readonly TrustedSigner[],
    number?
  ]
): Opened {
  for (const reader of identities ?? []) {
    const opened = openSealed(file, reader, trusted, now)
    // Only "not for you" is worth another key: anything else is a verdict
    // about the file itself.
    if (opened.ok === true || opened.error !== 'not-for-you') return opened
  }
  return { error: 'not-for-you' }
}
