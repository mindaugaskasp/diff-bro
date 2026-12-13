import type { LoadedSide } from '../../../Modules/Comparison/renderer'
import type { SideName } from '../Comparison/SideName'

// The comparison, as a launch from the terminal reads and fills it.
export interface CliComparison {
  readonly left: unknown
  readonly right: unknown
  readonly blockedFiles: readonly unknown[]
  readonly receive: (side: SideName, file: LoadedSide | null) => void
  readonly showNotice: (text: string) => void
  $patch(refused: { blockedFiles: (string | object)[]; cliBlocked: string }): void
}

// The tabs, as a launch from the terminal makes room in them.
interface CliTabs {
  readonly canHost: (isTransient: boolean) => boolean
  readonly newTab: (asked: { ['transient']: boolean }) => unknown
  readonly markActiveTransient: (isTransient: boolean) => void
}

export interface CliComparing {
  readonly diff: CliComparison
  readonly tabs: CliTabs
}
