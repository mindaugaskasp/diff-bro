import type { RunnerStatus } from '../Domain/Program/RunnerStatus'
import type { RunState } from '../Domain/Report/RunState'

export interface RunnerState {
  status: RunnerStatus | null
  // Why main turned the last change down, or what it noticed, per language.
  settingsMessage: { language: string; error: string | null; notice: string | null } | null
  // One per tab.
  runs: Record<string, RunState>
  isListening: boolean
}
