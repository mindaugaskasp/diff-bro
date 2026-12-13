// A field that opens with one of these is read as a formula when the file
// is opened in a spreadsheet, and these came from a file the person did
// not write. A leading apostrophe makes it text.
const FORMULA_START = /^[=+\-@\t\r]/u
const NEEDS_QUOTES = /["\n\r,]/u

function fieldText(held: unknown): string {
  if (typeof held === 'string') return held
  return typeof held === 'number' || typeof held === 'boolean' ? held.toString() : ''
}

function csvField(held: unknown): string {
  const text = fieldText(held)
  const safe = FORMULA_START.test(text) ? `'${text}` : text
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

// Rows as CSV text, each ended as RFC 4180 asks.
export function toCsv(rows: readonly (readonly unknown[])[]): string {
  return rows.map((row) => row.map(csvField).join(',')).join('\r\n')
}
