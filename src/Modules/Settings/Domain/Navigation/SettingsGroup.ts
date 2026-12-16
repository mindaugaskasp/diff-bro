export interface SettingsPage {
  readonly id: string
  readonly labelKey: string
}

export interface SettingsGroup {
  readonly id: string
  readonly labelKey: string
  readonly pages: readonly SettingsPage[]
}
