import type { LanClient } from '../Contract/LanClient'
import type { LanDesk } from './LanDesk'
import type { LanEvents } from './LanEvents'

export interface LanStorePorts {
  readonly client: LanClient
  readonly events: LanEvents
  readonly desk: LanDesk
}
