import type { ClaudeClient } from '../Contract/ClaudeClient'
import type { ConnectionActions, Self } from './ClaudeStore'

type AppActions = Pick<
  ConnectionActions,
  'loadApps' | 'connectApp' | 'loadActivity' | 'clearActivity'
>

// The user's Claude apps and the log of what Claude did, as main tells of them.
export function appActions(client: ClaudeClient): AppActions & ThisType<Self> {
  return {
    async loadApps(): Promise<void> {
      const reply = await client.claudeApps({})
      if (reply.ok) this.apps = reply.value
    },
    // A cancel is the user's answer: it leaves no outcome behind.
    async connectApp(target): Promise<void> {
      this.connectingTarget = target
      this.connectOutcome = null
      const reply = await client.connectClaudeApp({ target })
      this.connectingTarget = ''
      this.apps = reply.ok ? reply.value.apps : reply.error.apps
      if (!reply.ok) this.connectOutcome = { target, outcome: reply.error.code }
      else if (reply.value.kind === 'connected') this.connectOutcome = { target, outcome: 'ok' }
    },
    async loadActivity(): Promise<void> {
      const reply = await client.claudeActivity({})
      if (reply.ok) this.activity = reply.value
    },
    async clearActivity(): Promise<void> {
      await client.clearClaudeActivity({})
      this.activity = []
    }
  }
}
