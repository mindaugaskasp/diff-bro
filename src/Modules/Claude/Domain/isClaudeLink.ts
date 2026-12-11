const CLAUDE_LINK = /^https:\/\/(www\.)?claude\.ai\/\S*$/i

// Whether a text is nothing but a claude.ai URL: a stored artifact or chat.
// This only sorts; opening is gated by main's own allowlist.
export function isClaudeLink(text: string): boolean {
  return !text.includes('\n') && CLAUDE_LINK.test(text)
}
