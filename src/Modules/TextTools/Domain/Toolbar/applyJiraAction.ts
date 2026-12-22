import { bulletLines } from './bulletLines'
import { mapLines } from './mapLines'
import { prefixLine } from './prefixLine'
import type { SelectionEdit } from './SelectionEdit'
import { TextSelection } from './TextSelection'
import type { SelectionRange } from './SelectionRange'

// Heading levels and the one-line quote exclude one another.
const LINE_MARKER = /^(h[1-6]\.|bq\.)\s+/
const BULLETED_LINE = /^([*#]+)\s/
// A two-column skeleton; its first heading is left selected, to be typed over.
const TABLE = ['||Column||Column||', '| | |', ''].join('\n')
const FIRST_HEADING = { offset: 2, length: 6 }

const wrapIn =
  (prefix: string, suffix = prefix): SelectionEdit =>
  (selection) =>
    selection.wrap(prefix, suffix)
const lineMarker =
  (marker: string): SelectionEdit =>
  (selection) =>
    prefixLine(selection, marker, LINE_MARKER)
const bullet =
  (marker: string): SelectionEdit =>
  (selection) =>
    bulletLines(selection, marker)

// Nesting is the marker repeated: ** is a second-level bullet.
function stepIn(line: string): string {
  const marker = BULLETED_LINE.exec(line)?.[1]
  return marker === undefined ? line : marker.charAt(0) + line
}

function stepOut(line: string): string {
  const marker = BULLETED_LINE.exec(line)?.[1] ?? ''
  return marker.length > 1 ? line.slice(1) : line
}

// [text|url]: a selection becomes the label, with the caret in the url slot.
function link(selection: TextSelection): TextSelection {
  if (selection.picked === '') {
    return selection.replaceWith('[text|url]', selection.start + 1, selection.start + 5)
  }
  const linked = `[${selection.picked}|]`
  const caret = selection.start + linked.length - 1
  return selection.replaceWith(linked, caret, caret)
}

const EDITS: ReadonlyMap<string, SelectionEdit> = new Map<string, SelectionEdit>([
  ['bold', wrapIn('*')],
  ['italic', wrapIn('_')],
  ['underline', wrapIn('+')],
  ['strike', wrapIn('-')],
  ['code', wrapIn('{{', '}}')],
  ['h1', lineMarker('h1.')],
  ['h2', lineMarker('h2.')],
  ['h3', lineMarker('h3.')],
  ['quote', lineMarker('bq.')],
  ['bullet', bullet('*')],
  ['numbered', bullet('#')],
  ['indent', (selection): TextSelection => mapLines(selection, stepIn)],
  ['outdent', (selection): TextSelection => mapLines(selection, stepOut)],
  ['table', (selection): TextSelection => selection.insertBlock(TABLE, FIRST_HEADING)],
  ['codeblock', (selection): TextSelection => selection.wrapBlock('{code}', '{code}')],
  ['link', link]
])

export function applyJiraAction(id: string, selection: SelectionRange): TextSelection | null {
  const edit = EDITS.get(id)
  return edit ? edit(new TextSelection(selection.text, selection.start, selection.end)) : null
}
