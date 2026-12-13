type Fields = Readonly<Record<string, unknown>>

const fieldsOf = (held: unknown): Fields =>
  typeof held === 'object' && held !== null ? { ...held } : {}

// The settings file as fields; none for a file that is no settings.
export function settingsFile(text: unknown): Fields {
  try {
    return fieldsOf(JSON.parse(typeof text === 'string' ? text : '{}'))
  } catch {
    return {}
  }
}
