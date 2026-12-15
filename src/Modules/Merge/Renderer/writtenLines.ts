import type { EditorRange } from './EditorRange'
import type { MergeEditor } from './MergeEditor'
import { wholeLines } from './wholeLines'

interface Written {
  readonly editor: MergeEditor
  readonly range: EditorRange
  readonly lines: readonly string[]
  // The region holds no lines: it is a place to insert.
  readonly isEmpty: boolean
}

// Puts lines in a region's place and answers how many: none leaves the
// region a place to insert again. The text's own ending is used, so
// answering a region in a CRLF file does not write LF into the middle of it.
export function writtenLines({ editor, range, lines, isEmpty }: Written): number {
  const target = wholeLines(editor, range, isEmpty)
  const isAtEnd = target.endLineNumber >= editor.lineCount() && target.endColumn > 1
  const eol = editor.eol()
  const text = lines.length > 0 ? lines.join(eol) + (isAtEnd ? '' : eol) : ''
  editor.replace(target, text)
  return lines.length
}
