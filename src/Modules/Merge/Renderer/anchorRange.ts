import type { EditorRange } from './EditorRange'
import type { MergeEditor } from './MergeEditor'

// Where a region is anchored. One that holds lines runs to the end of its
// last line; one our side emptied is a point. That is the whole difference,
// and why it is read back off the anchor and not remembered beside it: the
// editor moves the anchor through every edit, undo included.
export function anchorRange(...[line, count, editor]: [number, number, MergeEditor]): EditorRange {
  const start = { startLineNumber: line, startColumn: 1 }
  if (count === 0) return { ...start, endLineNumber: line, endColumn: 1 }
  const last = line + count - 1
  return { ...start, endLineNumber: last, endColumn: editor.lineEnd(last) }
}
