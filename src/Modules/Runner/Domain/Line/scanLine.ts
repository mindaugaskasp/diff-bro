import type { LineScan } from './LineScan'
import type { Syntax } from './syntaxOf'

// The string or comment a position sits in.
interface Inside {
  readonly close: string
  readonly hasEscapes: boolean
}

export interface Carried {
  readonly inside: Inside | null
  readonly depth: number
}

type Facts = Pick<LineScan, 'hasCode' | 'lastChar' | 'depth'>

interface Walk {
  readonly index: number
  readonly inside: Inside | null
  readonly facts: Facts
}

const OPENERS = '([{'
const CLOSERS = ')]}'

// Inside a string or comment: skip escapes, look for its end.
function stepInside(line: string, walk: Walk, inside: Inside): Walk {
  const { index } = walk
  if (inside.hasEscapes && line.charAt(index) === '\\') return { ...walk, index: index + 2 }
  if (!line.startsWith(inside.close, index)) return { ...walk, index: index + 1 }
  return { ...walk, index: index + inside.close.length, inside: null }
}

function codeFacts(facts: Facts, char: string): Facts {
  if (char.trim() === '') return facts
  const opened = OPENERS.includes(char) ? 1 : 0
  const closed = CLOSERS.includes(char) ? 1 : 0
  return { hasCode: true, lastChar: char, depth: Math.max(0, facts.depth + opened - closed) }
}

// Outside one: note code and brackets, or enter a string or comment.
function stepOutside(line: string, walk: Walk, syntax: Syntax): Walk {
  const { index } = walk
  if (syntax.comments.some((token) => line.startsWith(token, index))) {
    return { ...walk, index: line.length }
  }
  if (syntax.block && line.startsWith(syntax.block[0], index)) {
    return { ...walk, index: index + 2, inside: { close: syntax.block[1], hasEscapes: false } }
  }
  const facts = codeFacts(walk.facts, line.charAt(index))
  const quote = syntax.quotes.find((token) => line.startsWith(token, index))
  if (quote === undefined) return { index: index + 1, inside: null, facts }
  return { index: index + quote.length, inside: { close: quote, hasEscapes: true }, facts }
}

function canSpanLines(syntax: Syntax, inside: Inside): boolean {
  return syntax.multilineQuotes.includes(inside.close) || inside.close === syntax.block?.[1]
}

export function scanLine(
  line: string,
  syntax: Syntax,
  carried: Carried
): { scan: LineScan; carried: Carried } {
  let walk: Walk = {
    index: 0,
    inside: carried.inside,
    facts: { hasCode: false, lastChar: '', depth: carried.depth }
  }
  while (walk.index < line.length) {
    walk = walk.inside ? stepInside(line, walk, walk.inside) : stepOutside(line, walk, syntax)
  }
  const inside = walk.inside && canSpanLines(syntax, walk.inside) ? walk.inside : null
  const scan = {
    ...walk.facts,
    isStartingInside: carried.inside !== null,
    isOpenAtEnd: inside !== null,
    indent: line.length - line.trimStart().length,
    text: line
  }
  return { scan, carried: { inside, depth: walk.facts.depth } }
}
