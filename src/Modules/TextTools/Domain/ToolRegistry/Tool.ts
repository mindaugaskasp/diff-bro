export interface Tool {
  // Stable: it is also what the recent list stores.
  readonly id: string
  readonly nameKey: string
  readonly icon: string
  // The catalogue key of its one-word action.
  readonly kindKey: string
  readonly descKey: string
  // The menu action that opens it.
  readonly action: string
}
