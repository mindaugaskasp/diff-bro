import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'
import type { OpenChoice } from './createOpenPromptStore'
import type { OpenedDraft } from '../../Domain/Opening/OpenedDraft'
import type { FilePort } from '../ComparisonStore/FilePort'
import type { OpenPrompt } from './OpenPrompt'

// The tabs, as the route of opened files reaches them.
interface OpenTabs {
  // Whether another tab can be opened.
  canHost: () => boolean
  newTab: () => void
  // Marks the tab on screen as one this route opened.
  markOpenWith: () => void
  isOpenWithTab: () => boolean
  // The file of a snippet tab opened from a file, which is still open,
  // under the name its tab goes by.
  openedFile: () => { readonly name: string; readonly path: string } | null
  openSnippet: (draft: OpenedDraft, name: string) => void
}

export interface OpenRoutePorts {
  readonly comparison: () => ComparisonStore
  readonly files: FilePort
  readonly tabs: OpenTabs
  readonly ask: (prompt: OpenPrompt) => Promise<OpenChoice>
  // The languages the snippet picker offers.
  readonly offeredLanguages: readonly string[]
  // What to say when every tab is in use, of the files it covers.
  readonly tabsFullMessage: (files: readonly unknown[]) => string
}
