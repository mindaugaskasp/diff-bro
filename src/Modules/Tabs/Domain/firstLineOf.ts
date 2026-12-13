const MOST_LETTERS = 24

// A line has to hold a letter or a digit before it can name anything: the
// first line that is not empty called a JSON tab by a single bracket.
const SAYS_SOMETHING = /[\p{L}\p{N}]/u

// The first line of a text that says something, cut short; empty where
// none does.
export function firstLineOf(text: unknown): string {
  const lines = (typeof text === 'string' ? text : '').split('\n')
  const line = lines.map((each) => each.trim()).find((each) => SAYS_SOMETHING.test(each)) ?? ''
  return line.length > MOST_LETTERS ? `${line.slice(0, MOST_LETTERS - 1)}…` : line
}
