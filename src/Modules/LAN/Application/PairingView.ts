import type { Stage } from './Stage'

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
