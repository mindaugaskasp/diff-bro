// True only for https://claude.ai and its subdomains. Parsed with the URL
// API, so claude.ai@evil.com, claude.ai.evil.com, http and userinfo or port
// games all resolve to their real host and fail; the dot boundary refuses
// notclaude.ai.
export function isClaudeUrl(raw: unknown): boolean {
  try {
    const url = new URL(typeof raw === 'string' ? raw : '')
    const host = url.hostname.toLowerCase()
    return url.protocol === 'https:' && (host === 'claude.ai' || host.endsWith('.claude.ai'))
  } catch {
    return false
  }
}
