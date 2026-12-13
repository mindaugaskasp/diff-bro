// The query comes trimmed and lower-cased; an empty one matches everything.
export function isHomeMatch(name: string, query: string): boolean {
  return query === '' || name.toLowerCase().includes(query)
}
