const TAG_MAX = 40

// The tag a received item is filed under: its sender, nested under lan. A
// slash in their name must not nest any deeper.
export function receivedTag(from: unknown): string {
  const sender = typeof from === 'string' || typeof from === 'number' ? String(from) : ''
  const tag = `lan/${sender.replaceAll('/', '-')}`.trim().toLowerCase().slice(0, TAG_MAX)
  return tag.replace(/[\s/]+$/, '')
}
