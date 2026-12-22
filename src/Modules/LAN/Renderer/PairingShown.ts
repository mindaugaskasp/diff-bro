// One add in progress, as a screen shows it. A request this side has only
// just started has no id yet.
export interface PairingShown {
  readonly id?: string | undefined
  readonly role: string
  readonly stage: string
  readonly fp: string
  readonly name: string
  readonly expiresAt?: number | undefined
  readonly code?: string | undefined
  readonly confirm?: string | undefined
}
