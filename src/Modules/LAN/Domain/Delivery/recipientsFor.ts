import type { TrustedKey } from './TrustedKey'

// The trusted keys for some fingerprints, in the order asked, or null when
// any of them is not trusted: an item only ever goes to someone already trusted.
export function recipientsFor(
  fingerprints: readonly string[],
  trusted: readonly TrustedKey[]
): TrustedKey[] | null {
  const recipients = fingerprints.flatMap((fingerprint) =>
    trusted.filter((known) => known.fingerprint === fingerprint).slice(0, 1)
  )
  return recipients.length === fingerprints.length ? recipients : null
}
