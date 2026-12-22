import type { CardSizing } from './useCardSize'
import type { HandoffPorts } from './HandoffPorts'
import type { LauncherSources } from './LauncherSources'
import type { ComposeLanguages } from './ComposeLanguages'
import type { ComposeLibrary } from './ComposeLibrary'

interface LauncherLibrary extends ComposeLibrary {
  // The launcher has a store of its own: the library is read again at
  // each summons, for the main window may have changed it.
  readonly reload: () => void
}

export interface LauncherPorts {
  readonly library: LauncherLibrary
  readonly sources: LauncherSources
  readonly languages: ComposeLanguages
  readonly handoff: HandoffPorts
  readonly sizing: CardSizing
  // A row the main window shows, by its kind and id alone.
  readonly openInMain: (row: { readonly kind: string; readonly id: string }) => void
}
