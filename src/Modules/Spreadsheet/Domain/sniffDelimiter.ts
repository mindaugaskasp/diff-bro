import { DelimitedParser } from './DelimitedParser'

const SNIFF_ROWS = 20
const CANDIDATES = [',', '\t', ';', '|']

// A delimiter scores only when the head of the text agrees on a row width above
// one: the reading that parses, not the commonest character.
function scoreOf(text: string, delimiter: string): number {
  const { rows } = new DelimitedParser(delimiter, SNIFF_ROWS).parse(text)
  const width = rows[0]?.length ?? 0
  if (width < 2) return 0
  return rows.every((row) => row.length === width) ? width : 0
}

export function sniffDelimiter(text: string): string {
  let best = ','
  let bestScore = 0
  for (const delimiter of CANDIDATES) {
    const score = scoreOf(text, delimiter)
    if (score > bestScore) {
      best = delimiter
      bestScore = score
    }
  }
  return best
}
