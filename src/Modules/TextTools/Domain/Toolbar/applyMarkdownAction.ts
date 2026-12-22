import { bulletLines } from './bulletLines'
import { mapLines } from './mapLines'
import { prefixLine } from './prefixLine'
import type { SelectionEdit } from './SelectionEdit'
import { TextSelection } from './TextSelection'
import type { SelectionRange } from './SelectionRange'

// Heading levels and the quote exclude one another.
const LINE_MARKER = /^(#{1,6}|>)\s+/
const BULLETED_LINE = /^(\s*)([-*+]|\d+[.)])\s/
// Two spaces to the level, as the Markdown parser reads depth back.
const LEVEL = '  '
// A two-column skeleton; its first heading is left selected, to be typed over.
const TABLE = ['| Column | Column |', '| --- | --- |', '|  |  |', ''].join('\n')
const FIRST_HEADING = { offset: 2, length: 6 }

const wrapIn =
  (marker: string): SelectionEdit =>
  (selection) =>
    selection.wrap(marker, marker)
const lineMarker =
  (marker: string): SelectionEdit =>
  (selection) =>
    prefixLine(selection, marker, LINE_MARKER)
const bullet =
  (marker: string): SelectionEdit =>
  (selection) =>
    bulletLines(selection, marker)

// Only a list line steps: indenting a paragraph would make it a code block.
function stepIn(line: string): string {
  return BULLETED_LINE.test(line) ? LEVEL + line : line
}

function stepOut(line: string): string {
  if (!BULLETED_LINE.test(line)) return line
  return line.startsWith(LEVEL) ? line.slice(LEVEL.length) : line.replace(/^\s+/, '')
}

// [text](url): a selection becomes the label, with the caret in the url slot.
function link(selection: TextSelection): TextSelection {
  if (selection.picked === '') {
    return selection.replaceWith('[text](url)', selection.start + 1, selection.start + 5)
  }
  const linked = `[${selection.picked}]()`
  const caret = selection.start + linked.length - 1
  return selection.replaceWith(linked, caret, caret)
}

const EDITS: ReadonlyMap<string, SelectionEdit> = new Map<string, SelectionEdit>([
  ['bold', wrapIn('**')],
  ['italic', wrapIn('*')],
  ['strike', wrapIn('~~')],
  ['code', wrapIn('`')],
  ['h1', lineMarker('#')],
  ['h2', lineMarker('##')],
  ['h3', lineMarker('###')],
  ['quote', lineMarker('>')],
  ['bullet', bullet('-')],
  // Every numbered line gets "1."; a renderer renumbers.
  ['numbered', bullet('1.')],
  ['task', bullet('- [ ]')],
  ['indent', (selection): TextSelection => mapLines(selection, stepIn)],
  ['outdent', (selection): TextSelection => mapLines(selection, stepOut)],
  ['table', (selection): TextSelection => selection.insertBlock(TABLE, FIRST_HEADING)],
  ['codeblock', (selection): TextSelection => selection.wrapBlock('```', '```')],
  ['link', link]
])

export function applyMarkdownAction(id: string, selection: SelectionRange): TextSelection | null {
  const edit = EDITS.get(id)
  return edit ? edit(new TextSelection(selection.text, selection.start, selection.end)) : null
}
