// Text as one literal /bin/sh word, for the scripts this app generates. Single
// quotes suppress every expansion; the one character they cannot hold is
// closed, escaped and reopened.
export function shQuote(text: unknown): string {
  return `'${String(text).replaceAll("'", String.raw`'\''`)}'`
}
