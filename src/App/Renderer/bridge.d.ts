import type { ClaudeClient, ClaudeStorePorts } from '../../Modules/Claude/renderer'
import type { ShimClient } from '../../Modules/Cli/renderer'
import type { RunnerClient, RunnerStorePorts } from '../../Modules/Runner/renderer'
import type { MailClient } from '../../Modules/Mail/renderer'
import type { HashClient } from '../../Modules/TextTools/renderer'
import type { CopyText } from '../../Shared/Ports/CopyText'

// What the composition root reads off the preload's window.api.
interface Bridge
  extends HashClient, ShimClient, RunnerClient, ClaudeClient, Pick<MailClient, 'mailHandoff'> {
  readonly onInboxChanged: ClaudeStorePorts['onInboxChanged']
  // What main sends while a run goes on.
  readonly onRunOutput: RunnerStorePorts['reports']['onOutput']
  readonly onRunExit: RunnerStorePorts['reports']['onExit']
  readonly copyText: CopyText
  // Sharing's three channels for the configuration archive, still legacy.
  readonly backupConfig: (parts: unknown, passphrase: string) => Promise<unknown>
  readonly backupConfigTo: (parts: unknown, passphrase: string, target: string) => Promise<unknown>
  readonly restoreConfig: (passphrase: string) => Promise<unknown>
}

declare global {
  interface Window {
    readonly api: Bridge
  }
}
