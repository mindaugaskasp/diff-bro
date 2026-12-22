import type { Setup } from '../Domain/Setup/Setup'
import type { ClaudeApps } from './Ports/ClaudeApps'
import type { Target } from './Target'

export interface AppConnectPorts {
  readonly apps: ClaudeApps
  readonly setup: () => Setup
  // Asked in main, of the user, before anything outside the app is touched.
  readonly isConfirmed: (caller: unknown, target: Target, setup: Setup) => Promise<boolean>
}
