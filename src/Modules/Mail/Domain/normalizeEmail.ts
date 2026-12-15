// Trimmed, since a pasted address usually carries whitespace; empty for
// anything that is not text. A stored address is read back as untrusted.
export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : ''
}
