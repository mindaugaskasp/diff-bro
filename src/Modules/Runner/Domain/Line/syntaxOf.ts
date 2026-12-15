import { isRunnableLanguage } from '../Language/isRunnableLanguage'
import type { Language } from '../Language/Language'

export interface Syntax {
  readonly comments: readonly string[]
  readonly block: readonly [string, string] | null
  readonly quotes: readonly string[]
  readonly multilineQuotes: readonly string[]
}

const SYNTAX: Readonly<Record<Language, Syntax>> = {
  python: {
    comments: ['#'],
    block: null,
    quotes: ['"""', "'''", '"', "'"],
    multilineQuotes: ['"""', "'''"]
  },
  php: {
    comments: ['//', '#'],
    block: ['/*', '*/'],
    quotes: ['"', "'"],
    multilineQuotes: ['"', "'"]
  },
  curl: { comments: ['#'], block: null, quotes: ['"', "'"], multilineQuotes: ['"', "'"] }
}

// What a lexer needs to know of a language, or null for one that cannot run.
export function syntaxOf(language: unknown): Syntax | null {
  return isRunnableLanguage(language) ? SYNTAX[language] : null
}
