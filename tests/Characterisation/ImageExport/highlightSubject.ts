// The one file that knows where code is coloured for a picture: the
// role a token is painted in, a line as coloured runs, and the lines of a
// text kept coloured as its grammar arrives. The suite beside it is frozen
// through the conversion; only these bindings move.
//
// The editor's tokenizer is a script.
import { vi } from 'vitest'
import type { Ref } from 'vue'
import { useHighlightedCode as legacyHighlighted } from '../../../src/renderer/src/composables/useHighlightedCode.js'
import * as legacy from '../../../src/renderer/src/utils/highlight.js'

type Loose = (...given: readonly unknown[]) => unknown

const run = (code: unknown, ...given: readonly unknown[]): never =>
  (code as Loose)(...given) as never

export interface Token {
  readonly offset: number
  readonly type: string
}

export interface Span {
  readonly text: string
  readonly role: string
}

// The colours code is painted in.
export const SYNTAX_ROLES = legacy.SYNTAX_ROLES as readonly string[]

// The role a token of the editor's is painted in; none for plain text.
export const roleOf = (type: unknown): string => run(legacy.roleOf, type)

// One line as coloured runs that together are the line.
export const spansFor = (line: unknown, tokens?: readonly Token[] | null): Span[] =>
  run(legacy.spansFor, line, tokens)

// What reads a text into tokens: the editor, or a stand-in.
export interface Tokenizer {
  // Starts the load of a language's grammar.
  warm: (language: string) => void
  // A line of tokens a line of text; null where it has none to give.
  tokenize: (body: string, language: string) => (readonly Token[])[] | null
}

const editor: { tokenizer: Tokenizer | null } = { tokenizer: null }

vi.mock('monaco-editor', () => ({
  editor: {
    createModel: (_text: string, language: string): object => {
      editor.tokenizer?.warm(language)
      return { dispose: (): void => undefined }
    },
    tokenize: (body: string, language: string): unknown =>
      editor.tokenizer?.tokenize(body, language) ?? null
  }
}))

export interface Highlighted {
  readonly lines: Ref<Span[][]>
  // The grammar has landed, or never will.
  readonly isSettled: Ref<boolean>
}

// The lines of a text, coloured, and kept so as the text, the language
// and the grammar change.
export function highlightedCode(
  ...[text, language, tokenizer]: [() => string, () => string, Tokenizer]
): Highlighted {
  editor.tokenizer = tokenizer
  const { lines, settled } = (legacyHighlighted as Loose)(text, language) as {
    lines: Ref<Span[][]>
    settled: Ref<boolean>
  }
  return { lines, isSettled: settled }
}
