import type { ComparisonView } from './ComparisonView'

// Split view is for text and for diagrams, which draw two pictures side by
// side or one stitched layout. It means nothing to a grid, a tree or a
// streamed comparison, and a control that cannot act reads as broken.
export function canSplitView(view: ComparisonView | null | undefined): boolean {
  const isSettled = view?.isReady === true && view.mode !== 'paste'
  return isSettled && (view.comparableKind === 'text' || view.comparableKind === 'diagram')
}
