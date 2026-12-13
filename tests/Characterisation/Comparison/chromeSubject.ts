// The one file that knows where the chrome of a comparison is decided: the
// toolbar's document actions, what a saved row shows, what a pasted side
// is called, and which view options a comparison has. The suite beside it
// is frozen through the conversion; only these bindings move.
import { canIgnoreWhitespace as moduleCanIgnore } from '../../../src/Modules/Comparison/Domain/ViewOption/canIgnoreWhitespace'
import { canSplitView as moduleCanSplit } from '../../../src/Modules/Comparison/Domain/ViewOption/canSplitView'
import type { ComparisonView } from '../../../src/Modules/Comparison/Domain/ViewOption/ComparisonView'
import { DEFAULT_SIDE_NAME as MODULE_DEFAULT_NAME } from '../../../src/Modules/Comparison/Domain/Side/defaultSideName'
import { FOLD_ORDER as MODULE_FOLD_ORDER } from '../../../src/Modules/Comparison/Domain/Toolbar/foldOrder'
import { hasSplitPanes as moduleHasPanes } from '../../../src/Modules/Comparison/Domain/ViewOption/hasSplitPanes'
import { isDefaultSideName as moduleIsDefault } from '../../../src/Modules/Comparison/Domain/Side/isDefaultSideName'
import { MAX_SIDE_NAME as MODULE_MAX_NAME } from '../../../src/Modules/Comparison/Domain/Side/maxSideName'
import { rowFormatKey as moduleFormatKey } from '../../../src/Modules/Comparison/Domain/LibraryRow/rowFormatKey'
import { rowTags as moduleRowTags } from '../../../src/Modules/Comparison/Domain/LibraryRow/rowTags'
import { shouldOpenSemantic as moduleShouldOpen } from '../../../src/Modules/Comparison/Domain/ViewOption/shouldOpenSemantic'
import { shouldRestoreSemantic as moduleShouldRestore } from '../../../src/Modules/Comparison/Domain/ViewOption/shouldRestoreSemantic'
import { sideName as moduleSideName } from '../../../src/Modules/Comparison/Domain/Side/sideName'
import {
  type ToolbarAction,
  type ToolbarState,
  toolbarActions as moduleActions
} from '../../../src/Modules/Comparison/Domain/Toolbar/toolbarActions'

export type { ToolbarAction, ToolbarState }

// ── the toolbar ──────────────────────────────────────────────────────────────

// The order the bar sheds controls under pressure, least important first.
export const FOLD_ORDER: readonly string[] = MODULE_FOLD_ORDER

export const toolbarActions = (state: ToolbarState): ToolbarAction[] => moduleActions(state)

// ── a saved row ──────────────────────────────────────────────────────────────

export const rowFormatKey = (entry: unknown): string | null => moduleFormatKey(entry)
export const rowTags = (entry: unknown): string[] => moduleRowTags(entry)

// ── a pasted side ────────────────────────────────────────────────────────────

export const MAX_SIDE_NAME: number = MODULE_MAX_NAME
export const DEFAULT_SIDE_NAME: Readonly<Record<string, string>> = MODULE_DEFAULT_NAME
export const sideName = (side: unknown, name?: unknown): string =>
  name === undefined ? moduleSideName(side) : moduleSideName(side, name)
export const isDefaultSideName = (name?: unknown): boolean => moduleIsDefault(name)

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

const storeView = (view: View | null): ComparisonView | null => view

export const canSplitView = (view: View | null): boolean => moduleCanSplit(storeView(view))
export const hasSplitPanes = (view: View): boolean => moduleHasPanes(storeView(view) ?? {})
export const canIgnoreWhitespace = (view: View | null): boolean => moduleCanIgnore(storeView(view))
export const shouldOpenSemantic = (view: View | null): boolean => moduleShouldOpen(storeView(view))
// Whether a restored snapshot opens in its semantic view.
export const shouldRestoreSemantic = (payload: unknown, view: View | null): boolean =>
  moduleShouldRestore(payload, storeView(view))
