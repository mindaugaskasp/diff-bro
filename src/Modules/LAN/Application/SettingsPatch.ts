// The settings a window may change. When notifications are held back until is
// set only by silencing them.
export interface SettingsPatch {
  readonly isEnabled?: boolean | undefined
  readonly isVisible?: boolean | undefined
  readonly hasPopups?: boolean | undefined
  readonly name?: string | undefined
}
