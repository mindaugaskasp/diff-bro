import type { ClaudeClient } from '../Contract/ClaudeClient'
import type { Desk } from './Desk'

export interface ClaudeStorePorts {
  readonly client: ClaudeClient
  readonly desk: Desk
  // Main saying the inbox changed.
  readonly onInboxChanged: (listener: () => Promise<void>) => void
}
