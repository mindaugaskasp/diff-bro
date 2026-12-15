// What of the user's settings the session acts on.
export interface SessionSettings {
  readonly isEnabled: boolean
  // Whether this computer announces itself to others.
  readonly isVisible: boolean
  readonly name: string
}
