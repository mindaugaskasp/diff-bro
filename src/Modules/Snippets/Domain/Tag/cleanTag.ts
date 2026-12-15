const MAX_TAG_CHARS = 40

function textOf(name: unknown): string {
  if (typeof name === 'string') return name
  return typeof name === 'number' ? String(name) : ''
}

// A tag as it is kept: trimmed, lower case, capped, and never ending in a
// separator, typed or made by the cut.
export function cleanTag(name: unknown): string {
  return textOf(name)
    .trim()
    .toLowerCase()
    .slice(0, MAX_TAG_CHARS)
    .replace(/[\s/]+$/u, '')
}
