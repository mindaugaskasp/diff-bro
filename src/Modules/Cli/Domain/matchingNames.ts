const TOKEN = '{{'

function textOf(given: unknown): string {
  return typeof given === 'string' || typeof given === 'number' ? String(given) : ''
}

// The stored names a typed text could grow into. None once a name was typed in
// full, which is finishing it; none for a name carrying a template token on
// either side, which the editor expands on save into something nobody chose.
export function matchingNames(typed: unknown, names: unknown): string[] {
  const text = textOf(typed)
  if (text.trim() === '' || text.includes(TOKEN)) return []
  const lower = text.toLowerCase()
  const stored = (Array.isArray(names) ? names : []).map((name) => textOf(name).trim())
  if (stored.some((name) => name.toLowerCase() === lower)) return []
  return stored.filter(
    (name) =>
      name.length > text.length && name.toLowerCase().startsWith(lower) && !name.includes(TOKEN)
  )
}
