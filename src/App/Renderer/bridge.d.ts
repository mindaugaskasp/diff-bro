import type { ClaudeClient, ClaudeStorePorts } from '../../Modules/Claude/renderer'
import type { ShimClient } from '../../Modules/Cli/renderer'
import type { LanClient, LanEvents } from '../../Modules/LAN/renderer'
import type { RunnerClient, RunnerStorePorts } from '../../Modules/Runner/renderer'
import type { MailClient } from '../../Modules/Mail/renderer'
import type { HashClient } from '../../Modules/TextTools/renderer'
import type { VaultClient } from '../../Modules/Vault/renderer'
import type { CopyText } from '../../Shared/Ports/CopyText'

// An answer of a legacy channel, whose shape is its own.
type LegacyAnswer = Readonly<Record<string, unknown>>

// What the composition root reads off the preload's window.api.
interface Bridge
  extends
    HashClient,
    ShimClient,
    RunnerClient,
    ClaudeClient,
    LanClient,
    VaultClient,
    Pick<MailClient, 'mailHandoff'> {
  readonly onInboxChanged: ClaudeStorePorts['onInboxChanged']
  // What main says of sharing on the local network without being asked.
  readonly onLanChanged: LanEvents['onChanged']
  readonly onLanPairing: LanEvents['onPairing']
  readonly onLanItemArrived: LanEvents['onOfferArrived']
  readonly onLanItemsChanged: LanEvents['onOffersChanged']
  readonly onLanRevoked: LanEvents['onRevoked']
  // What main sends while a run goes on.
  readonly onRunOutput: RunnerStorePorts['reports']['onOutput']
  readonly onRunExit: RunnerStorePorts['reports']['onExit']
  readonly copyText: CopyText
  // Sharing's three channels for the configuration archive, still legacy.
  readonly backupConfig: (parts: unknown, passphrase: string) => Promise<unknown>
  readonly backupConfigTo: (parts: unknown, passphrase: string, target: string) => Promise<unknown>
  readonly restoreConfig: (passphrase: string) => Promise<unknown>
  // Sharing's file dialogs for a sealed diff, still legacy.
  readonly shareExport: (sealable: object, fingerprints: readonly string[]) => Promise<LegacyAnswer>
  readonly shareImport: () => Promise<LegacyAnswer>
  readonly shareImportPath: (path: string) => Promise<LegacyAnswer>
}

declare global {
  interface Window {
    readonly api: Bridge
  }
}
