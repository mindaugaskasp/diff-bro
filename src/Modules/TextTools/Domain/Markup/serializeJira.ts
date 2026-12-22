import type { BlockDraft, BlockDrafts, InlineDrafts } from './BlockDraft'
import { clampLevel } from './clampLevel'
import type { InlineDraft } from './InlineDraft'

type InlineWriter = (node: InlineDraft) => string
type BlockWriter = (block: BlockDraft) => string[]

const emphasis =
  (marker: string): InlineWriter =>
  (node) =>
    `${marker}${inlinesText(node.inlines)}${marker}`

function linkText(node: InlineDraft): string {
  const href = node.href ?? ''
  return node.label === node.href ? `[${href}]` : `[${node.label ?? ''}|${href}]`
}

const INLINE_WRITERS: ReadonlyMap<string, InlineWriter> = new Map<string, InlineWriter>([
  ['text', (node): string => node.text ?? ''],
  ['strong', emphasis('*')],
  ['em', emphasis('_')],
  ['ins', emphasis('+')],
  ['del', emphasis('-')],
  ['code', (node): string => `{{${node.text ?? ''}}}`],
  ['link', linkText]
])

function inlinesText(nodes: InlineDrafts = []): string {
  return nodes.map((node) => INLINE_WRITERS.get(node.type ?? '')?.(node) ?? '').join('')
}

// Depth is the marker repeated. Jira has no task syntax, so a task loses its box.
function entryLines(block: BlockDraft): string[] {
  const marker = block.isOrdered === true ? '#' : '*'
  return (block.items ?? []).map(
    (entry) => `${marker.repeat(Math.max(1, entry.depth ?? 1))} ${inlinesText(entry.inlines)}`
  )
}

function rowText(cells: readonly InlineDrafts[], separator: string): string {
  return `${separator} ${cells.map((cell) => inlinesText(cell)).join(` ${separator} `)} ${separator}`
}

function tableLines(block: BlockDraft): string[] {
  const head = block.head ?? []
  const rows = (block.rows ?? []).map((row) => rowText(row, '|'))
  return head.length > 0 ? [rowText(head, '||'), ...rows] : rows
}

const paragraphLines: BlockWriter = (block) => (block.lines ?? []).map((line) => inlinesText(line))

const BLOCK_WRITERS: ReadonlyMap<string, BlockWriter> = new Map<string, BlockWriter>([
  [
    'heading',
    (block): string[] => [`h${String(clampLevel(block.level))}. ${inlinesText(block.inlines)}`]
  ],
  ['paragraph', paragraphLines],
  ['list', entryLines],
  ['table', tableLines],
  // bq. takes one line; a quote can hold a heading and three paragraphs.
  ['quote', (block): string[] => ['{quote}', serializeJira(block.children), '{quote}']],
  ['code', (block): string[] => ['{code}', block.code ?? '', '{code}']]
])

// The inverse of parseJira. A block of a kind it does not know is a paragraph.
export function serializeJira(blocks: BlockDrafts): string {
  return (blocks ?? [])
    .map((block) => {
      const write = BLOCK_WRITERS.get(block?.type ?? '') ?? paragraphLines
      return write(block ?? {}).join('\n')
    })
    .join('\n\n')
}
