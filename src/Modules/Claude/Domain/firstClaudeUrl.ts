const CLAUDE_URL = /https:\/\/(?:www\.)?claude\.ai\/\S*/i

// The first claude.ai URL anywhere in a text, for a row's Open link action.
export function firstClaudeUrl(text: unknown): string | null {
  const whole = typeof text === 'string' || typeof text === 'number' ? String(text) : ''
  return CLAUDE_URL.exec(whole)?.[0] ?? null
}
