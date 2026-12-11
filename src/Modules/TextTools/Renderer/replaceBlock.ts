import { blockAtCaret } from './blockAtCaret'
import type { FormatOutcome } from './FormatOutcome'

type Build = (root: Element, block: Element) => Element

function codeBlock(root: Element, block: Element): Element {
  const pre = root.ownerDocument.createElement('pre')
  pre.className = 'ji-code'
  pre.textContent = block.textContent || ' '
  return pre
}

function rowOf(root: Element, cellTag: string, labels: readonly string[]): Element {
  const row = root.ownerDocument.createElement('tr')
  for (const label of labels) {
    const cell = root.ownerDocument.createElement(cellTag)
    cell.textContent = label
    row.append(cell)
  }
  return row
}

function sectionOf(root: Element, tag: string, row: Element): Element {
  const section = root.ownerDocument.createElement(tag)
  section.append(row)
  return section
}

// A two-column skeleton, built element by element: nothing here is parsed from
// a string (hard rule 8).
function table(root: Element): Element {
  const wrap = root.ownerDocument.createElement('div')
  wrap.className = 'ji-table-wrap'
  const grid = root.ownerDocument.createElement('table')
  grid.className = 'ji-table'
  grid.append(
    sectionOf(root, 'thead', rowOf(root, 'th', ['Column', 'Column'])),
    sectionOf(root, 'tbody', rowOf(root, 'td', ['', '']))
  )
  wrap.append(grid)
  return wrap
}

const BUILDS: ReadonlyMap<string, Build> = new Map<string, Build>([
  ['codeblock', codeBlock],
  ['table', table]
])

// Puts a code block or a table where the caret's block was.
export function replaceBlock(id: string, root: Element, range: Range): FormatOutcome {
  const build = BUILDS.get(id)
  const block = build ? blockAtCaret(root, range) : null
  if (!build || !block) return 'declined'
  block.replaceWith(build(root, block))
  return 'formatted'
}
