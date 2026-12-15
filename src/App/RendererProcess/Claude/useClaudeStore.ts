import {
  type ClaudeClient,
  type ClaudeStorePorts,
  createClaudeStore
} from '../../../Modules/Claude/renderer'
import { claudeDesk } from './claudeDesk'

const client: ClaudeClient = {
  claudeConnection: (request) => window.api.claudeConnection(request),
  setClaudeConnection: (request) => window.api.setClaudeConnection(request),
  claudeActivity: (request) => window.api.claudeActivity(request),
  clearClaudeActivity: (request) => window.api.clearClaudeActivity(request),
  claudeApps: (request) => window.api.claudeApps(request),
  connectClaudeApp: (request) => window.api.connectClaudeApp(request),
  inboxList: (request) => window.api.inboxList(request),
  inboxRead: (request) => window.api.inboxRead(request),
  inboxDiscard: (request) => window.api.inboxDiscard(request)
}

// Main saying the inbox changed.
const onInboxChanged: ClaudeStorePorts['onInboxChanged'] = (listener) => {
  window.api.onInboxChanged(listener)
}

export const useClaudeStore = createClaudeStore({ client, desk: claudeDesk, onInboxChanged })
