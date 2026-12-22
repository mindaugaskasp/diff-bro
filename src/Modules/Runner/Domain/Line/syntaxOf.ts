import { isRunnableLanguage } from '../Language/isRunnableLanguage'
import type { Language } from '../Language/Language'
import type { Syntax } from './Syntax'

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
