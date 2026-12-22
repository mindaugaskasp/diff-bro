import { defineStore } from 'pinia'
import { reportActions } from './reportActions'
import { runActions } from './runActions'
import type { RunnerStoreDefinition } from './RunnerStore'
import { settingsActions } from './settingsActions'
import type { RunnerState } from './RunnerState'
import type { RunnerStorePorts } from './RunnerStorePorts'

// What the window knows of the languages and of each tab's run. Main holds the
// truth; this shows what main answered.
export function createRunnerStore({ client, reports }: RunnerStorePorts): RunnerStoreDefinition {
  return defineStore('runner', {
    state: (): RunnerState => ({
      status: null,
      settingsMessage: null,
      runs: {},
      isListening: false
    }),
    actions: { ...settingsActions(client), ...reportActions(reports), ...runActions(client) }
  })
}
