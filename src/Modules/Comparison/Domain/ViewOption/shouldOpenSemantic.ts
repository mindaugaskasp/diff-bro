import type { ComparisonView } from './ComparisonView'

// Whether a freshly loaded pair opens in its semantic view. Diagrams,
// lockfiles and grids open in the view they are for: a Mermaid pair read
// as lines re-indents everything below a node put in, and a spreadsheet
// read as lines cannot be read at all.
export function shouldOpenSemantic(view: ComparisonView | null | undefined): boolean {
  const { canCompareDiagram, canCompareDeps, delimitedFormat } = view ?? {}
  return canCompareDiagram === true || canCompareDeps === true || Boolean(delimitedFormat)
}
