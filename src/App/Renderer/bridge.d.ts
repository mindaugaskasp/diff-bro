import type { ShimClient } from '../../Modules/Cli/renderer'
import type { MailClient } from '../../Modules/Mail/renderer'
import type { HashClient } from '../../Modules/TextTools/renderer'
import type { CopyText } from '../../Shared/Ports/CopyText'

// What the composition root reads off the preload's window.api.
interface Bridge extends HashClient, ShimClient, Pick<MailClient, 'mailHandoff'> {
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
