import type { Opened } from './Opened'
import type { Reader } from './openedEnvelope'
import { type TrustedSigner, openSealed } from './openSealed'

// With any of the identities this machine holds: the current one first, then
// the retired. A diff sealed to a key before it was replaced is still
// addressed to a key held here, and refusing it would make a rotation destroy
// unopened diffs. Retired keys only ever open; nothing is signed or sealed
// with one again.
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
