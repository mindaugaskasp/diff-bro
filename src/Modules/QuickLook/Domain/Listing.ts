import type { QuickLookRow } from './QuickLookRow'

export interface Listing {
  readonly query: unknown
  readonly matchedTools: readonly QuickLookRow[]
  readonly snippets: readonly QuickLookRow[]
  readonly isToolsOpen: boolean
  readonly isLibraryOpen?: boolean
  readonly recentTools?: readonly string[] | null | undefined
  readonly isLibraryUnreadable?: boolean
}
