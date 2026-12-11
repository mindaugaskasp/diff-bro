import type { PrismToken } from 'prismjs/components/prism-core'
import { prism } from './prism'

export interface MiniSpan {
  readonly text: string
  // One of the five roles the --syn-* tokens paint, or '' for plain.
  readonly role: string
}

// Snippet language ids are Monaco's; a few differ from Prism's.
const GRAMMARS: ReadonlyMap<string, string> = new Map([
  ['shell', 'bash'],
  ['curl', 'bash'],
  ['dockerfile', 'docker'],
  ['html', 'markup'],
  ['xml', 'markup']
])

// Anything unlisted stays plain: identifiers and punctuation are most of a
// line, and colouring them is what stops the rest from standing out.
const ROLES: ReadonlyMap<string, string> = new Map([
  ['comment', 'comment'],
  ['prolog', 'comment'],
  ['doctype', 'comment'],
  ['cdata', 'comment'],
  ['string', 'string'],
  ['attr-value', 'string'],
  ['char', 'string'],
  ['regex', 'string'],
  ['number', 'number'],
  ['boolean', 'number'],
  ['constant', 'number'],
  ['keyword', 'keyword'],
  ['atrule', 'keyword'],
  ['important', 'keyword'],
  ['key', 'property'],
  ['attr-name', 'property'],
  ['property', 'property'],
  ['tag', 'property'],
  ['selector', 'property'],
  ['builtin', 'property'],
  ['class-name', 'property'],
  ['function', 'property']
])

function grammarFor(language: string | null | undefined): object | null {
  if (!language || language === 'plaintext') return null
  const name = GRAMMARS.get(language) ?? language
  const grammar = Object.hasOwn(prism.languages, name) ? prism.languages[name] : null
  return typeof grammar === 'object' ? grammar : null
}

// Prism nests tokens; a preview wants one flat run for each coloured stretch. A
// nested token keeps its own role where it has one and its parent's otherwise,
// so a string inside a tag still reads as a string.
function flatSpans(tokens: readonly (string | PrismToken)[], inherited: string): MiniSpan[] {
  return tokens.flatMap((token) => {
    if (typeof token === 'string') return [{ text: token, role: inherited }]
    const role = ROLES.get(token.type) ?? inherited
    if (typeof token.content === 'string') return [{ text: token.content, role }]
    return flatSpans(Array.isArray(token.content) ? token.content : [token.content], role)
  })
}

// Neighbours of one role merge, so a line is a handful of spans and not dozens.
function mergeNeighbours(spans: readonly MiniSpan[]): MiniSpan[] {
  const merged: MiniSpan[] = []
  for (const span of spans.filter((candidate) => candidate.text !== '')) {
    const last = merged.at(-1)
    if (last?.role === span.role)
      merged[merged.length - 1] = { ...last, text: last.text + span.text }
    else merged.push(span)
  }
  return merged
}

// One line as coloured runs that cover it whole: joining them gives it back.
export function miniSpans(line: string, language: string | null | undefined): MiniSpan[] {
  const plain = [{ text: line, role: '' }]
  const grammar = grammarFor(language)
  if (grammar === null || line === '') return plain
  try {
    const spans = mergeNeighbours(flatSpans(prism.tokenize(line, grammar), ''))
    // Colour must never cost a character of the snippet.
    return spans.map((span) => span.text).join('') === line ? spans : plain
  } catch {
    return plain
  }
}
