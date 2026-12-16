import type { QuickLookRow } from '../Domain/QuickLookRow'

export interface LauncherSources {
  readonly snippetRows: () => QuickLookRow[]
  readonly toolRows: () => QuickLookRow[]
  readonly recentTools: () => readonly string[]
  readonly isLibraryUnreadable: () => boolean
}
