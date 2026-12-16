export interface OnboardingStore {
  readonly registry: unknown[]
  readonly tours: Readonly<Record<string, string>>
  readonly tips: Readonly<Record<string, unknown>>
  readonly tourOf: (id: string) => unknown
  readonly today: () => string
  readonly noteFront: (day: string) => void
  readonly setShowTips: (isOn: boolean) => void
}

interface SavedEntry {
  readonly id: string
  readonly tags?: readonly string[]
}

export interface VaultStore {
  readonly entries: readonly SavedEntry[]
  readonly remove: (id: string) => unknown
}

export interface ClaudeStore {
  readonly inbox: unknown
}

export interface ConfigBackupStore {
  readonly open: (mode: string) => unknown
}
