import type { Term } from './Term'

const ESCAPE = String.fromCodePoint(27)

const CODES: ReadonlyMap<string, number> = new Map([
  ['dim', 2],
  ['bold', 1],
  ['cyan', 36],
  ['green', 32],
  ['red', 31],
  ['amber', 33]
])

// Text in a colour, or as it is on a terminal that takes none.
export function paint(colour: string, text: string, term: Term): string {
  const code = CODES.get(colour)
  if (!term.isColoured || code === undefined) return text
  return `${ESCAPE}[${String(code)}m${text}${ESCAPE}[0m`
}
