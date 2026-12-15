import type { EditorRange } from './EditorRange'
import type { MergeEditor } from './MergeEditor'

// The range covering whole lines, so a replacement never leaves half of one.
// An empty region is a place to insert: a range cannot say that by itself,
// since an empty region and a one-line one start alike.
export function wholeLines(
  ...[editor, range, isEmpty = false]: [MergeEditor, EditorRange, boolean?]
): EditorRange {
  const start = { startLineNumber: range.startLineNumber, startColumn: 1 }
  if (isEmpty) return { ...start, endLineNumber: range.startLineNumber, endColumn: 1 }
  const last = editor.lineCount()
  return range.endLineNumber >= last
    ? { ...start, endLineNumber: last, endColumn: editor.lineEnd(last) }
    : { ...start, endLineNumber: range.endLineNumber + 1, endColumn: 1 }
}
