import type { QuickLookRow } from '../Domain/QuickLookRow'

// What the launcher lists, from outside the module: the snippets of the
// library as rows, the tools as rows, and the tools the main window
// used last, which it stores.
export interface LauncherSources {
  readonly snippetRows: () => QuickLookRow[]
  readonly toolRows: () => QuickLookRow[]
  readonly recentTools: () => readonly string[]
}
