// What the user chose for sharing on the local network.
export interface LanSettings {
  readonly isEnabled: boolean
  // Whether this computer announces itself to others.
  readonly isVisible: boolean
  readonly hasPopups: boolean
  // Notifications are held back until then; zero for not at all.
  readonly silencedUntil: number
  readonly name: string
}
