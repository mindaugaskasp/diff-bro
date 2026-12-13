import type { QuickLookRow } from './QuickLookRow'

// What the list is made of: what was typed, the tools it finds, the
// snippets, whether the tools are unfolded, and the tools last used.
export interface Listing {
  readonly query: unknown
  readonly matchedTools: readonly QuickLookRow[]
  readonly snippets: readonly QuickLookRow[]
  readonly isToolsOpen: boolean
  readonly recentTools?: readonly string[] | null | undefined
}
