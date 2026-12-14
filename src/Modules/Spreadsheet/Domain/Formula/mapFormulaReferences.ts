// A reference, fenced on both sides so LOG10, 1.5E10 and A1B2 are not taken for one.
const REFERENCE = /(?<![A-Za-z0-9_.$])(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,7})(?![A-Za-z0-9_.(])/g
const LETTERS = 26
const CODE_BEFORE_A = 64

export interface CellReference {
  readonly written: string
  // '$' where the axis is absolute, '' where it is relative.
  readonly columnPin: string
  readonly rowPin: string
  // Both counted from 1.
  readonly column: number
  readonly row: number
}

function columnNumberOf(letters: string): number {
  let column = 0
  for (const letter of letters.toUpperCase()) {
    column = column * LETTERS + letter.charCodeAt(0) - CODE_BEFORE_A
  }
  return column
}

// The capture groups, in order; every one takes part in a match, so a missing pin arrives as ''.
type ReferenceGroups = readonly [columnPin: string, letters: string, rowPin: string, digits: string]

function referenceOf(written: string, groups: ReferenceGroups): CellReference {
  const [columnPin, letters, rowPin, digits] = groups
  return { written, columnPin, rowPin, column: columnNumberOf(letters), row: Number(digits) }
}

// A doubled quote is an escape.
function closingQuote(text: string, start: number, quote: string): number {
  let index = start + 1
  while (index < text.length) {
    if (text[index] !== quote) index += 1
    else if (text[index + 1] === quote) index += 2
    else return index + 1
  }
  return text.length
}

function nextQuote(text: string, from: number): number {
  const found = [text.indexOf('"', from), text.indexOf("'", from)].filter((index) => index >= 0)
  return found.length > 0 ? Math.min(...found) : text.length
}

// Quoted text is skipped: a "literal" or a 'sheet name' can look like a reference.
export function mapFormulaReferences(
  text: string,
  rewrite: (reference: CellReference) => string
): string {
  let mapped = ''
  let index = 0
  while (index < text.length) {
    const quote = text[index]
    const isQuoted = quote === '"' || quote === "'"
    const end = isQuoted ? closingQuote(text, index, quote) : nextQuote(text, index)
    const span = text.slice(index, end)
    mapped += isQuoted
      ? span
      : span.replaceAll(REFERENCE, (written: string, ...groups: ReferenceGroups) =>
          rewrite(referenceOf(written, groups))
        )
    index = end
  }
  return mapped
}
