// A store file's text as what it holds; an empty store for a file that is
// missing or does not parse.
export function parsedStore(raw: unknown): unknown {
  try {
    const parsed: unknown = JSON.parse(typeof raw === 'string' ? raw : '{}')
    return parsed ?? {}
  } catch {
    return {}
  }
}
