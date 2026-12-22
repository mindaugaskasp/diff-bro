import type { Asking } from './Ports/Asking'
import type { ProgramFinder } from './Ports/ProgramFinder'
import type { ProgramRunner } from './Ports/ProgramRunner'
import type { SettingsStore } from './Ports/SettingsStore'

export interface ChoicePorts {
  readonly runner: Pick<ProgramRunner, 'versionOutput'>
  readonly store: SettingsStore
  readonly finder: ProgramFinder
  readonly asking: Omit<Asking, 'isFirstRunConfirmed'>
}
