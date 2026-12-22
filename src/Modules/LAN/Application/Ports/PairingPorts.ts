import type { Codes } from './Codes'
import type { Connection } from './Connection'
import type { PairingView } from '../PairingView'
import type { ConnectionHandlers } from './ConnectionHandlers'

export interface Timers {
  readonly set: (run: () => void, delayMs: number) => unknown
  readonly clear: (timer: unknown) => void
}

export interface PairingPorts {
  readonly identity: {
    readonly fp: string
    readonly keyText: string
    // The name this computer goes by now.
    readonly name: () => string
  }
  readonly codes: Codes
  readonly connect: (fingerprint: string, handlers: ConnectionHandlers) => Promise<Connection>
  // Throws for text that is not a key.
  readonly parseKey: (text: string) => { readonly fp: string; readonly key: unknown }
  readonly storeKey: (key: unknown, fingerprint: string, name: string) => Promise<void>
  readonly emit: (view: PairingView) => void
  readonly isVisible: () => boolean
  // Counts a request against the address it came from.
  readonly isRequestAllowed: (remote: string) => boolean
  readonly newId: () => string
  readonly timers: Timers
  readonly now: () => number
  readonly log?: ((message: string) => void) | undefined
}
