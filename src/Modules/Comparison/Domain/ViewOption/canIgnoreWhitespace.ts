import type { ComparisonView } from './ComparisonView'

// Ignoring whitespace is the text editor's alone: no other viewer reads
// it.
export function canIgnoreWhitespace(view: ComparisonView | null | undefined): boolean {
  return view?.isReady === true && view.mode !== 'paste' && view.comparableKind === 'text'
}
