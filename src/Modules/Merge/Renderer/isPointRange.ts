import type { EditorRange } from './EditorRange'

// A place between two characters: a region our side emptied, which is
// somewhere to insert and not something to replace.
export function isPointRange(range: EditorRange): boolean {
  return range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn
}
