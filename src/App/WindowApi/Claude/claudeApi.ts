import type { ModuleApi } from '../composePreload'
import type { PreloadPorts } from '../Channel/PreloadPorts'

type Calls = Pick<
  ModuleApi,
  | 'claudeConnection'
  | 'claudeApps'
  | 'connectClaudeApp'
  | 'setClaudeConnection'
  | 'claudeActivity'
  | 'clearClaudeActivity'
  | 'inboxList'
  | 'inboxRead'
  | 'inboxDiscard'
>

interface Events {
  readonly onInboxChanged: (listener: () => void) => void
}

// The Claude connection: booleans in, summaries and one proposal by id out.
export function claudeApi(modules: ModuleApi, listen: PreloadPorts['listen']): Calls & Events {
  return {
    claudeConnection: modules.claudeConnection,
    claudeApps: modules.claudeApps,
    connectClaudeApp: modules.connectClaudeApp,
    setClaudeConnection: modules.setClaudeConnection,
    claudeActivity: modules.claudeActivity,
    clearClaudeActivity: modules.clearClaudeActivity,
    inboxList: modules.inboxList,
    inboxRead: modules.inboxRead,
    inboxDiscard: modules.inboxDiscard,
    onInboxChanged: (listener): void => {
      listen('inbox:changed', () => {
        listener()
      })
    }
  }
}
