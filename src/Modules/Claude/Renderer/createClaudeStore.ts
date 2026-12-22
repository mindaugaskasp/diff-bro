import { defineStore } from 'pinia'
import type { ClaudeState, ClaudeStoreDefinition } from './ClaudeStore'
import { connectionActions } from './connectionActions'
import { inboxActions } from './inboxActions'
import { settleActions } from './settleActions'
import type { ClaudeStorePorts } from './ClaudeStorePorts'

// What the window knows of the connection and of the proposals that wait.
// Main holds the truth; this shows what main answered.
export function createClaudeStore(ports: ClaudeStorePorts): ClaudeStoreDefinition {
  return defineStore('claude', {
    state: (): ClaudeState => ({
      connection: null,
      isConfirming: false,
      error: null,
      activity: [],
      inbox: [],
      hiddenIds: [],
      selectedIds: [],
      undoable: null,
      reviewing: {},
      apps: null,
      connectingTarget: '',
      connectOutcome: null,
      isWatching: false
    }),
    actions: {
      ...connectionActions(ports.client),
      ...inboxActions(ports),
      ...settleActions(ports)
    }
  })
}
