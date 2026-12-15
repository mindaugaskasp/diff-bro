import type { CodeToken } from '../Domain/spansFor'

// What reads a text into tokens: the editor, bound in the composition
// root.
export interface Tokenizer {
  // Starts the load of a language's grammar. It may throw for a language
  // it does not know.
  readonly warm: (language: string) => void
  // A line of tokens a line of text; null where it has none to give.
  readonly tokenize: (body: string, language: string) => readonly (readonly CodeToken[])[] | null
}
