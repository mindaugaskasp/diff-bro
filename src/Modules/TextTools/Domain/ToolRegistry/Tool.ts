export interface Tool {
  // Stable: it is also what the recent list stores.
  readonly id: string
  readonly nameKey: string
  readonly icon: string
  // The catalogue key of its one-word action.
  readonly kindKey: string
  readonly descKey: string
  // An older, longer name: a search finds the tool by it, and nothing shows it.
  readonly aliasKey?: string
  // The menu action that opens it.
  readonly action: string
}
