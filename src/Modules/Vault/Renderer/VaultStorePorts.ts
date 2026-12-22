import type { Persistence } from '../../../Shared/Ports/Persistence'
import type { VaultClient } from '../Contract/VaultClient'
import type { VaultDesk } from './VaultDesk'
import type { VaultSharing } from './VaultSharing'

export interface VaultStorePorts {
  readonly client: VaultClient
  readonly persistence: Persistence
  readonly desk: VaultDesk
  readonly sharing: VaultSharing
}
