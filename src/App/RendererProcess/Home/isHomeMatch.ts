// The query comes trimmed and lower-cased; an empty one matches everything.
export function isHomeMatch(words: readonly string[], query: string): boolean {
  return query === '' || words.some((word) => word.toLowerCase().includes(query))
}
