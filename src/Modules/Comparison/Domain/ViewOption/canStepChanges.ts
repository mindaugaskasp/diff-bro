import type { ComparisonView } from './ComparisonView'

// Only the text editor has a list of changes to walk.
export function canStepChanges(view: ComparisonView | null | undefined): boolean {
  return view?.isReady === true && view.mode !== 'paste' && view.comparableKind === 'text'
}
