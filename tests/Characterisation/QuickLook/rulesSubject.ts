// The one file that knows where the rules of the quick look-up's list
// live: the snippets as rows, the rows in their order, where the
// selection may land, what a row leads with and what Enter does on it,
// and the tools it offers. The suites beside it are frozen through the
// conversion; only these bindings move.
import * as own from '../../../src/Modules/QuickLook/renderer'
import { TAGS_BEFORE_MORE, isSecret } from '../../../src/Modules/Snippets/renderer'
import { offeredTool } from '../../../src/App/RendererProcess/QuickLook/launcherPorts'
import { rowKind } from '../../../src/Shared/Ui/Row/rowKind'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import { rankedMatches } from '../../../src/Shared/Ui/Search/rankedMatches'

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export type Row = Readonly<Record<string, unknown>>

// ── the rows ─────────────────────────────────────────────────────────────────

// The snippets of the library as rows, the newest first.
export const snippetRows = (
  entries: readonly object[],
  languageOf: (entry: never) => string
): Row[] => run(own.snippetRows, entries, { languageOf, isSecret })

export interface Listing {
  query: unknown
  matchedTools: readonly Row[]
  snippets: readonly Row[]
  isToolsOpen: boolean
  isLibraryOpen?: boolean
  recentTools?: readonly string[] | null
  isLibraryUnreadable?: boolean
}

// Every row the launcher lists, in order.
export const listedRows = (listing: Listing): Row[] => run(own.listedRows, listing)

export const isSelectableRow = (row: Row | undefined): boolean => run(own.isSelectableRow, row)
export const selectableIndex = (listed: readonly Row[], from: number): number =>
  run(own.selectableIndex, listed, from)

// The rows a query finds, the best match first.
export const rank = (query: string, listed: readonly Row[] | null): Row[] =>
  run(rankedMatches, query, listed)

// ── one row ──────────────────────────────────────────────────────────────────

const iconOf = (lang: string): string => (rowKind(lang) as { icon: string }).icon

export const isInlineEditable = (row: Row | null | undefined): boolean =>
  run(own.isInlineEditable, row)
export const dotTags = (row: Row): string[] => run(own.dotTags, row, TAGS_BEFORE_MORE)
export interface Folds {
  isToolsOpen?: boolean
  isLibraryOpen?: boolean
}

const openFolds = (folds: Folds): { isToolsOpen: boolean; isLibraryOpen: boolean } => ({
  isToolsOpen: folds.isToolsOpen === true,
  isLibraryOpen: folds.isLibraryOpen === true
})

export const rowMark = (
  row: Row,
  folds: Folds = {}
): { icon: string; hue: string | null; isBare: boolean; badge: string | null } =>
  run(own.rowMark, row, { ...openFolds(folds), iconOf })
export const enterHintKey = (row: Row | null | undefined, folds: Folds = {}): string | null =>
  run(own.enterHintKey, row, openFolds(folds))

// ── the tools ────────────────────────────────────────────────────────────────

export const CONVERT_TOOLS = own.CONVERT_TOOLS as readonly {
  readonly id: string
  readonly nameKey: string
  readonly panel: string
}[]

// The tools as rows a query can find, named in English, hued and grouped as
// the Tools panel shows them.
export const convertItems = (): Row[] =>
  run(own.convertRows, { translate: createTranslator('en'), toolOf: offeredTool })
