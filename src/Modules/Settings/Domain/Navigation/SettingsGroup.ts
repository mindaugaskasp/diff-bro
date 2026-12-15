export interface SettingsPage {
  readonly id: string
  readonly labelKey: string
}

export interface SettingsGroup {
  readonly id: string
  readonly labelKey: string
  readonly pages: readonly SettingsPage[]
}

// The page the dialog shows, and the group that is unfolded.
export interface SettingsNav {
  readonly page: string
  readonly open: string | null
}
