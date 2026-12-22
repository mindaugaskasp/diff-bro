import type { Result } from '../../../Shared/Kernel/Result'
import type { PairingAdderService } from './PairingAdderService'
import type { PairingHolderService } from './PairingHolderService'
import type { Connection } from './Ports/Connection'
import type { Frame } from './Ports/Frame'

export interface Pairing {
  readonly add: PairingAdderService['add']
  readonly submitCode: PairingAdderService['submitCode']
  readonly cancel: (id: string) => Result<null, 'no-request'>
  readonly confirm: PairingHolderService['confirm']
  // Every request ends as a lost connection: sharing was turned off.
  readonly cancelAll: () => void
  readonly receive: (frame: Frame, connection: Connection) => void
  readonly hangUp: (connection: Connection) => void
}
