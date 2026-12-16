export type HomeEntryKind = 'diff' | 'received' | 'snippet'

// One tile or row on Home: a saved diff, a snippet or a tool.
export interface HomeTile {
  readonly kind: HomeEntryKind | 'tool'
  readonly id: string
  readonly name: string
  readonly hue: string
  readonly icon: string
  // The word for its format or language, where it has one.
  readonly formatKey?: string
  readonly tags: readonly string[]
  readonly action?: string
}
