// The fingerprints picked, as a list of its own: one of live state is a
// proxy, which a channel refuses. What is not a fingerprint is left out.
export function recipientPrints(picked: unknown): string[] {
  const given: unknown[] = Array.isArray(picked) ? picked : [picked]
  return given.filter((print) => typeof print === 'string').filter((print) => print !== '')
}
