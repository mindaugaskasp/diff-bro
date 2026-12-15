const FINGERPRINT = /^[0-9a-f]{32}$/

// Each fingerprint once, and nothing that is not one.
export function cleanFingerprints(given: unknown): string[] {
  if (!Array.isArray(given)) return []
  const unique: unknown[] = [...new Set(given)]
  return unique.filter(
    (entry): entry is string => typeof entry === 'string' && FINGERPRINT.test(entry)
  )
}
