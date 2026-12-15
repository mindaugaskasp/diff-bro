import type { Connection } from './Ports/Connection'

export type Stage =
  | 'connecting'
  | 'enter-code'
  | 'confirming'
  | 'waiting'
  | 'show-code'
  | 'confirm'
  | 'added'
  | 'mismatch'
  | 'cancelled'
  | 'expired'
  | 'declined'
  | 'connection-lost'

// What a screen is told of a request, at each step.
export interface PairingView {
  readonly id: string
  readonly role: 'adder' | 'holder'
  readonly stage: Stage
  readonly fp: string
  readonly name: string
  readonly expiresAt: number
  // On the holder's screen only, for the adder to type.
  readonly code?: string
  readonly confirm?: string
}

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
