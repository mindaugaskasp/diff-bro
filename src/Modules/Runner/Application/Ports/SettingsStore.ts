import type { RunnerSettings } from '../../Domain/Setting/RunnerSettings'

// A file only main writes: the window cannot point a language at a program.
export interface SettingsStore {
  settings(): RunnerSettings
  keep(settings: RunnerSettings): void
}
