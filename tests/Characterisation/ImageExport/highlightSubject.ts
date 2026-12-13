// The one file that knows where code is coloured for a picture: the
// role a token is painted in, a line as coloured runs, and the lines of a
// text kept coloured as its grammar arrives. The suite beside it is frozen
// through the conversion; only these bindings move.
import type { Ref } from 'vue'
import { roleOf as moduleRoleOf } from '../../../src/Modules/ImageExport/Domain/roleOf'
import { spansFor as moduleSpansFor } from '../../../src/Modules/ImageExport/Domain/spansFor'
import { SYNTAX_ROLES as MODULE_ROLES } from '../../../src/Modules/ImageExport/Domain/syntaxRoles'
import { useHighlightedCode } from '../../../src/Modules/ImageExport/Renderer/useHighlightedCode'

export interface Token {
  readonly offset: number
  readonly type: string
}

export interface Span {
  readonly text: string
  readonly role: string
}

// The colours code is painted in.
export const SYNTAX_ROLES: readonly string[] = MODULE_ROLES

// The role a token of the editor's is painted in; none for plain text.
export const roleOf = (type: unknown): string => moduleRoleOf(type)

// One line as coloured runs that together are the line.
export const spansFor = (line: unknown, tokens?: readonly Token[] | null): Span[] =>
  moduleSpansFor(line, tokens)

// What reads a text into tokens: the editor, or a stand-in.
export interface Tokenizer {
  // Starts the load of a language's grammar.
  warm: (language: string) => void
  // A line of tokens a line of text; null where it has none to give.
  tokenize: (body: string, language: string) => (readonly Token[])[] | null
}

export interface Highlighted {
  readonly lines: Ref<Span[][]>
  // The grammar has landed, or never will.
  readonly isSettled: Ref<boolean>
}

// The lines of a text, coloured, and kept so as the text, the language
// and the grammar change.
export const highlightedCode = (
  ...[text, language, tokenizer]: [() => string, () => string, Tokenizer]
): Highlighted => useHighlightedCode(text, language, tokenizer)
