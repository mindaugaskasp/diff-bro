// Some text in an editor, from one position up to another: lines and columns
// are 1-based, as the editor counts them.
export interface EditorRange {
  readonly startLineNumber: number
  readonly startColumn: number
  readonly endLineNumber: number
  readonly endColumn: number
}
