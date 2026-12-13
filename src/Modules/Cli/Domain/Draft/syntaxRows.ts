import { paint } from '../Terminal/paint'
import type { Term } from '../Terminal/Term'

// The syntax names folded into rows that fit, as help under the prompt: one
// name a line was a third of a screen. A name wider than the terminal still
// gets a row of its own.
export function syntaxRows(names: readonly string[], term: Term): string[] {
  const room = Math.max(1, term.width - 2)
  const rows: string[] = []
  let row = ''
  for (const name of names) {
    const joined = row === '' ? name : `${row} ${name}`
    if (row !== '' && joined.length > room) {
      rows.push(row)
      row = name
    } else {
      row = joined
    }
  }
  if (row !== '') rows.push(row)
  return rows.map((folded) => paint('dim', `  ${folded}`, term))
}
