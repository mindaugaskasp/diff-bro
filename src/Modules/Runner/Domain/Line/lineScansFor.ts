import type { LineScan } from './LineScan'
import { NO_LINE } from './noLine'
import { type Carried, scanLine } from './scanLine'
import type { Syntax } from './syntaxOf'

function scansOf(text: string, syntax: Syntax): LineScan[] {
  const scans = [NO_LINE]
  let carried: Carried = { inside: null, depth: 0 }
  for (const line of text.split('\n')) {
    const step = scanLine(line, syntax, carried)
    scans.push(step.scan)
    carried = step.carried
  }
  return scans
}

// One snippet is hovered many times between edits; scanning once per text keeps that cheap.
let memo: { syntax: Syntax; text: string; scans: readonly LineScan[] } | null = null

// A lexer, not a parser package: a grammar is an audit surface for a question
// answered by strings, comments, brackets and indent.
export function lineScansFor(syntax: Syntax, text: string): readonly LineScan[] {
  if (memo?.syntax !== syntax || memo.text !== text) {
    memo = { syntax, text, scans: scansOf(text, syntax) }
  }
  return memo.scans
}
