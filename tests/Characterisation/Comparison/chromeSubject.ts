// The one file that knows where the chrome of a comparison is decided: the
// toolbar's document actions, what a saved row shows, what a pasted side
// is called, and which view options a comparison has. The suite beside it
// is frozen through the conversion; only these bindings move.
import * as rowTagging from '../../../src/renderer/src/utils/diffRowTags.js'
import * as naming from '../../../src/renderer/src/utils/pasteNames.js'
import * as toolbar from '../../../src/renderer/src/utils/toolbarActions.js'
import * as chrome from '../../../src/renderer/src/utils/viewChrome.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

// ── the toolbar ──────────────────────────────────────────────────────────────

export interface ToolbarState {
  readonly isStreamed: boolean
  readonly hasUnsavedWork: boolean
  readonly canSave: boolean
  readonly isReady: boolean
  readonly comparableKind: string
  readonly isSavedDiff: boolean
  readonly isPaste: boolean
  readonly canExportImage: boolean
  readonly isSpreadsheet: boolean
  // The tab is reviewing a proposal.
  readonly isProposal?: boolean
}

export interface ToolbarAction {
  // Also the id of the command it runs.
  readonly id: string
  readonly labelKey: string
  readonly tipKey: string
  readonly icon: string
  readonly isDisabled: boolean
  // It draws its word beside the icon.
  readonly isLabelled?: boolean
  // The control is in the state it switches to.
  readonly isActive?: boolean
  // It never folds into the overflow menu.
  readonly isPinned: boolean
}

// The order the bar sheds controls under pressure, least important first.
export const FOLD_ORDER: readonly string[] = toolbar.FOLD_ORDER

const optional = (row: Fields, legacyKey: string, key: string): Fields =>
  legacyKey in row ? { [key]: row[legacyKey] } : {}

const actionOf = (row: Fields): ToolbarAction => ({
  id: String(row['id']),
  labelKey: String(row['labelKey']),
  tipKey: String(row['tipKey']),
  icon: String(row['icon']),
  isDisabled: row['disabled'] === true,
  ...optional(row, 'labelled', 'isLabelled'),
  ...optional(row, 'active', 'isActive'),
  isPinned: row['pinned'] === true
})

export function toolbarActions(state: ToolbarState): ToolbarAction[] {
  const { isReady, ...rest } = state
  const rows: Fields[] = run(toolbar.toolbarActions, { ...rest, ready: isReady })
  return rows.map(actionOf)
}

// ── a saved row ──────────────────────────────────────────────────────────────

export const rowFormatKey = (entry: unknown): string | null => run(rowTagging.rowFormatKey, entry)
export const rowTags = (entry: unknown): string[] => run(rowTagging.rowTags, entry)

// ── a pasted side ────────────────────────────────────────────────────────────

export const MAX_SIDE_NAME: number = naming.MAX_SIDE_NAME
export const DEFAULT_SIDE_NAME: Readonly<Record<string, string>> = naming.DEFAULT_SIDE_NAME
export const sideName = (side: unknown, name?: unknown): string =>
  name === undefined ? run(naming.sideName, side) : run(naming.sideName, side, name)
export const isDefaultSideName = (name?: unknown): boolean => run(naming.isDefaultSideName, name)

// ── the view options ─────────────────────────────────────────────────────────

export interface View {
  readonly isReady?: boolean
  readonly mode?: string
  readonly comparableKind?: string
  readonly isSideBySide?: boolean
  readonly canCompareDiagram?: boolean
  readonly canCompareDeps?: boolean
  readonly delimitedFormat?: string | null
}

const legacyView = (view: View | null): object | null => {
  if (!view) return null
  const { isReady, isSideBySide, ...rest } = view
  return { ...rest, ready: isReady, renderSideBySide: isSideBySide }
}

export const canSplitView = (view: View | null): boolean =>
  run(chrome.showsSplitView, legacyView(view))
export const hasSplitPanes = (view: View): boolean => run(chrome.hasSplitPanes, legacyView(view))
export const canIgnoreWhitespace = (view: View | null): boolean =>
  run(chrome.showsWhitespaceToggle, legacyView(view))
export const shouldOpenSemantic = (view: View | null): boolean =>
  run(chrome.shouldOpenSemantic, legacyView(view))
// Whether a restored snapshot opens in its semantic view.
export const shouldRestoreSemantic = (payload: unknown, view: View | null): boolean =>
  run(chrome.restoredSemanticView, payload, legacyView(view))
