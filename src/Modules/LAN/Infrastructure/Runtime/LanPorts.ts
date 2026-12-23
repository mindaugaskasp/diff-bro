import type { Network } from '../../Application/Ports/Network'
import type { Sharing } from '../../Application/Ports/Sharing'
import type { Sockets } from '../../Application/Ports/Sockets'
import type { Computer } from './readComputerName'

export interface LanPorts {
  // Identity, the trust store and sealing, which are Sharing's.
  readonly sharing: Sharing
  // Where each of the module's own files is kept.
  readonly profileFile: (name: 'lan.json' | 'lan-notices.json' | 'lan-inbox') => string
  readonly computer: Computer
  readonly clipboardText: () => Promise<string>
  readonly tellWindows: (channel: string, told: unknown) => void
  readonly log: (message: string) => void
  readonly reportFault: (message: string) => void
  readonly onIdentityChanged: (listener: () => void) => void
  // The platform's own, unless given.
  readonly sockets?: Sockets | undefined
  readonly connect?: Network['connect'] | undefined
}
