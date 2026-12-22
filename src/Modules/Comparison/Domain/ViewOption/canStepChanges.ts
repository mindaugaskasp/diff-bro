import type { ComparisonView } from './ComparisonView'

// A streamed or a dependency comparison lists no change to stand on.
const STEPPED: readonly unknown[] = ['text', 'tree', 'diagram', 'spreadsheet']

export function canStepChanges(view: ComparisonView | null | undefined): boolean {
  return view?.isReady === true && view.mode !== 'paste' && STEPPED.includes(view.comparableKind)
}
