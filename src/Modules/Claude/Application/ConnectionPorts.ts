import type { Setup } from '../Domain/Setup/Setup'
import type { ClaudeFiles } from './Ports/ClaudeFiles'
import type { GrantSeal } from './Ports/GrantSeal'
import type { Inbox } from './Ports/Inbox'

export interface ConnectionPorts {
  readonly vaultKey: () => Promise<Uint8Array | null>
  readonly seal: GrantSeal
  readonly files: ClaudeFiles
  readonly inbox: Inbox
  readonly setup: () => Setup
  readonly now: () => number
}
