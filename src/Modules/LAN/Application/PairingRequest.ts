import type { Connection } from './Ports/Connection'
import type { Stage } from './Stage'

// One add in progress, on either side of it.
export interface PairingRequest {
  readonly id: string
  readonly role: 'adder' | 'holder'
  readonly peerFp: string
  readonly name: string
  readonly nonce: string
  readonly expiresAt: number
  stage: Stage
  isDone: boolean
  // The holder closes right after accepting; that close must not win over the store.
  isStoring: boolean
  connection: Connection | null
  timer: unknown
  revealTimer: unknown
  // The other side's key, kept until the holder confirms: nothing is stored before.
  peerKey: unknown
  commit: string
  code: string
  confirm: string
}
