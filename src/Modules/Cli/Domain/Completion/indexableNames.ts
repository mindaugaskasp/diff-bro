// A name can arrive from whoever sent a shared bundle, and one of the surfaces
// completing against it is a terminal, where control characters are commands.
const CONTROLS = /\p{Cc}/gu

function fieldsOf(entry: unknown): Readonly<Record<string, unknown>> {
  return typeof entry === 'object' && entry !== null ? { ...entry } : {}
}

function nameOf(entry: Readonly<Record<string, unknown>>): string {
  const name = entry['name']
  const text = typeof name === 'string' || typeof name === 'number' ? String(name) : ''
  return text.replace(CONTROLS, '').trim()
}

// The names worth completing against: not secret, not empty, each once. A
// secret's name hints at what it is, and offering it elsewhere leaks intent.
export function indexableNames(entries: unknown): string[] {
  const names = new Set<string>()
  for (const entry of Array.isArray(entries) ? entries : []) {
    const fields = fieldsOf(entry)
    const name = nameOf(fields)
    if (name !== '' && fields['secret'] !== true) names.add(name)
  }
  return [...names]
}
