// The one file that knows where the rules of the quick look-up's list
// live: the snippets as rows, the rows in their order, where the
// selection may land, what a row leads with and what Enter does on it,
// and the tools it offers. The suites beside it are frozen through the
// conversion; only these bindings move.
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import * as rows from '../../../src/renderer/src/utils/quickLook.js'
import * as commands from '../../../src/renderer/src/utils/quickLookCommands.js'
import * as marks from '../../../src/renderer/src/utils/quickLookRow.js'

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export type Row = Readonly<Record<string, unknown>>

// The legacy rows say a flag bare; the typed ones ask it.
const FLAGS = [
  ['secret', 'isSecret'],
  ['favorite', 'isFavorite'],
  ['recent', 'isRecent'],
  ['bare', 'isBare']
] as const

const withFlags = (row: unknown, from: 0 | 1): never => {
  if (typeof row !== 'object' || row === null) return row as never
  const held: Record<string, unknown> = { ...row }
  for (const pair of FLAGS) {
    const [old, next] = [pair[from], pair[from === 0 ? 1 : 0]]
    if (old in held) {
      held[next] = held[old]
      Reflect.deleteProperty(held, old)
    }
  }
  return held as never
}
const typedRow = (row: unknown): never => withFlags(row, 0)
const legacy = (row: unknown): never => withFlags(row, 1)
const typedAll = (listed: readonly unknown[]): Row[] => listed.map((row) => typedRow(row))

// ── the rows ─────────────────────────────────────────────────────────────────

// The snippets of the library as rows, the newest first.
export const snippetRows = (
  entries: readonly object[],
  languageOf: (entry: never) => string
): Row[] => typedAll(run(rows.snippetRows, entries, languageOf))

export interface Listing {
  query: unknown
  matchedTools: readonly Row[]
  snippets: readonly Row[]
  isToolsOpen: boolean
  recentTools?: readonly string[] | null
}

// Every row the launcher lists, in order.
export const listedRows = (listing: Listing): Row[] =>
  typedAll(
    run(rows.resultRows, {
      query: listing.query,
      matchedTools: listing.matchedTools,
      snippets: listing.snippets.map((row) => legacy(row)),
      toolsOpen: listing.isToolsOpen,
      recentTools: listing.recentTools
    })
  )

export const isSelectableRow = (row: Row | undefined): boolean => run(rows.isSelectableRow, row)
export const selectableIndex = (listed: readonly Row[], from: number): number =>
  run(rows.selectableIndex, listed, from)

// The rows a query finds, the best match first.
export const rank = (query: string, listed: readonly Row[] | null): Row[] =>
  run(rows.rank, query, listed)

// ── one row ──────────────────────────────────────────────────────────────────

export const isInlineEditable = (row: Row | null | undefined): boolean =>
  run(marks.isInlineEditable, legacy(row))
export const dotTags = (row: Row): string[] => run(marks.dotTags, row)
export const rowMark = (
  row: Row,
  isToolsOpen?: boolean
): { icon: string; hue: string | null; isBare: boolean } =>
  typedRow(
    isToolsOpen === undefined ? run(marks.rowMark, row) : run(marks.rowMark, row, isToolsOpen)
  )
export const enterHintKey = (row: Row | null | undefined, isToolsOpen?: boolean): string | null =>
  isToolsOpen === undefined
    ? run(marks.enterHintKey, legacy(row))
    : run(marks.enterHintKey, legacy(row), isToolsOpen)

// ── the tools ────────────────────────────────────────────────────────────────

export const CONVERT_TOOLS = commands.CONVERT_TOOLS as readonly {
  readonly id: string
  readonly nameKey: string
  readonly panel: string
}[]

// The tools as rows a query can find, named in English.
export const convertItems = (): Row[] => run(commands.convertItems, createTranslator('en'))
