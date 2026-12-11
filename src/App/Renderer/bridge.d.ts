import type { MailClient } from '../../Modules/Mail/renderer'
import type { HashClient } from '../../Modules/TextTools/renderer'
import type { CopyText } from '../../Shared/Ports/CopyText'

// What the composition root reads off the preload's window.api.
interface Bridge extends HashClient, Pick<MailClient, 'mailHandoff'> {
  readonly copyText: CopyText
}

declare global {
  interface Window {
    readonly api: Bridge
  }
}
