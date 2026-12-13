const MAX_URL_LENGTH = 2048

// A URL snippet's link. Wider than the claude.ai allowlist, so the fence is
// the scheme: openExternal would otherwise open a local file, run a script
// handler or launch another application. Only http(s) reaches the browser,
// and the person still confirms.
export function isSafeExternalUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false
  const text = raw.trim()
  if (!text || text.length > MAX_URL_LENGTH) return false
  try {
    const { protocol } = new URL(text)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}
