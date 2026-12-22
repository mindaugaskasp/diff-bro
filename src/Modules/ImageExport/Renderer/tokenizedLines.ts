import { spansFor } from '../Domain/spansFor'
import type { Tokenizer } from './Tokenizer'
import type { CodeSpan } from '../Domain/CodeSpan'

export interface TokenizedLines {
  readonly lines: CodeSpan[][]
  // False while the grammar is still loading: every token comes back with
  // no type then, which is also what a language with no grammar gives.
  readonly isTyped: boolean
}

const plainLines = (body: string): CodeSpan[][] =>
  body.split('\n').map((line) => [{ text: line, role: '' }])

function tokensOf(
  ...[tokenizer, body, language]: [Tokenizer, string, string]
): ReturnType<Tokenizer['tokenize']> {
  try {
    return tokenizer.tokenize(body, language)
  } catch {
    return null
  }
}

// A text as lines of coloured runs: plain where the tokenizer has nothing
// to give, or no language is asked for.
export function tokenizedLines(
  ...[tokenizer, body, language]: [Tokenizer | null, string, string]
): TokenizedLines {
  const tokens = tokenizer && tokensOf(tokenizer, body, language)
  if (!tokens) return { lines: plainLines(body), isTyped: false }
  return {
    lines: body.split('\n').map((line, place) => spansFor(line, tokens[place])),
    isTyped: tokens.some((line) => line.some((token) => token.type !== ''))
  }
}
