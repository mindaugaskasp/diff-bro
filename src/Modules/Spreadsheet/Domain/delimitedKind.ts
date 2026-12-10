import { sniffDelimiter } from './sniffDelimiter'

export interface NamedText {
  readonly name?: string | undefined
  readonly content?: string | undefined
}

// Gated on the extension: prose is full of commas, and sniffing every text file
// into a grid would offer the toggle where it means nothing.
function delimiterFor(side: NamedText): string | null {
  const name = side.name ?? ''
  const text = side.content ?? ''
  if (!/\.(csv|tsv)$/i.test(name) || !text.trim()) return null
  return /\.tsv$/i.test(name) ? '\t' : sniffDelimiter(text)
}

// The delimiter both sides parse as, or null: the gate on offering the grid.
export function delimitedKind(
  left: NamedText | null | undefined,
  right: NamedText | null | undefined
): string | null {
  const delimiter = delimiterFor(left ?? {})
  return delimiter !== null && delimiter === delimiterFor(right ?? {}) ? delimiter : null
}
