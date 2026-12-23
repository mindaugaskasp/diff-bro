import type { BlockDraft, BlockDrafts, InlineDrafts, EntryDraft } from './BlockDraft'
import { clampLevel } from './clampLevel'
import type { InlineDraft } from './InlineDraft'
import { orderedStart } from './orderedStart'

type InlineWriter = (node: InlineDraft) => string
type BlockWriter = (block: BlockDraft, start: number) => string[]

const LEVEL = '  '
const ALIGN_RULES: ReadonlyMap<string | null | undefined, string> = new Map([
  ['left', ':---'],
  ['center', ':---:'],
  ['right', '---:']
])

const emphasis =
  (marker: string): InlineWriter =>
  (node) =>
    `${marker}${inlinesText(node.inlines)}${marker}`

const INLINE_WRITERS: ReadonlyMap<string, InlineWriter> = new Map<string, InlineWriter>([
  ['text', (node): string => node.text ?? ''],
  ['strong', emphasis('**')],
  ['em', emphasis('*')],
  ['del', emphasis('~~')],
  // Markdown has no underline, and <u> is markup the parser cannot read back.
  ['ins', emphasis('')],
  ['code', (node): string => `\`${node.text ?? ''}\``],
  ['link', (node): string => `[${node.label ?? ''}](${node.href ?? ''})`]
])

function inlinesText(nodes: InlineDrafts = []): string {
  return nodes.map((node) => INLINE_WRITERS.get(node.type ?? '')?.(node) ?? '').join('')
}

function boxOf(entry: EntryDraft): string {
  if (entry.isTask !== true) return ''
  return entry.isChecked === true ? '[x] ' : '[ ] '
}

// An ordered item is numbered by its position at its depth, not by its source digits.
function entryLines(block: BlockDraft, start = 1): string[] {
  const counters: number[] = [start - 1]
  return (block.items ?? []).map((entry) => {
    const depth = Math.max(1, entry.depth ?? 1)
    counters.length = depth
    const count = (counters[depth - 1] ?? 0) + 1
    counters[depth - 1] = count
    const marker = block.isOrdered === true ? `${String(count)}.` : '-'
    return `${LEVEL.repeat(depth - 1)}${marker} ${boxOf(entry)}${inlinesText(entry.inlines)}`
  })
}

function rowText(cells: readonly string[]): string {
  return `| ${cells.join(' | ')} |`
}

function cellTexts(cells: readonly InlineDrafts[]): string[] {
  return cells.map((cell) => inlinesText(cell))
}

// As wide as the head, or as the first row when there is none.
function widthOf(block: BlockDraft): number {
  const widths = [block.head ?? [], ...(block.rows ?? [])].slice(0, 2).map((cells) => cells.length)
  return widths.find((width) => width > 0) ?? 0
}

function ruleTexts(block: BlockDraft): string[] {
  return Array.from(
    { length: widthOf(block) },
    (_unused, column) => ALIGN_RULES.get(block.align?.[column]) ?? '---'
  )
}

function tableLines(block: BlockDraft): string[] {
  const head = block.head ?? []
  const rows = (block.rows ?? []).map((row) => rowText(cellTexts(row)))
  const body = [rowText(ruleTexts(block)), ...rows]
  return head.length > 0 ? [rowText(cellTexts(head)), ...body] : body
}

function quoteLines(block: BlockDraft): string[] {
  return serializeMarkdown(block.children)
    .split('\n')
    .map((line) => (line === '' ? '>' : `> ${line}`))
}

const paragraphLines: BlockWriter = (block) => (block.lines ?? []).map((line) => inlinesText(line))

const BLOCK_WRITERS: ReadonlyMap<string, BlockWriter> = new Map<string, BlockWriter>([
  [
    'heading',
    (block): string[] => [`${'#'.repeat(clampLevel(block.level))} ${inlinesText(block.inlines)}`]
  ],
  ['paragraph', paragraphLines],
  ['list', entryLines],
  ['table', tableLines],
  ['quote', quoteLines],
  ['code', (block): string[] => ['```', ...(block.code ?? '').split('\n'), '```']]
])

// The inverse of parseMarkdown. It normalises: the tree records structure, not
// which spelling produced it, so "* item" comes back as "- item".
export function serializeMarkdown(blocks: BlockDrafts): string {
  return (blocks ?? [])
    .map((block, index, drafts) => {
      const write = BLOCK_WRITERS.get(block?.type ?? '') ?? paragraphLines
      return write(block ?? {}, orderedStart(drafts, index)).join('\n')
    })
    .join('\n\n')
}
