export type HomeEntryKind = 'diff' | 'received' | 'snippet'

// One tile or row on Home: a saved diff, a snippet or a tool.
export interface HomeTile {
  readonly kind: HomeEntryKind | 'tool'
  readonly id: string
  readonly name: string
  readonly hue: string
  readonly icon: string
  readonly tags: readonly string[]
  readonly action?: string
}

// A saved diff or a snippet, which Home draws as a row.
export interface HomeEntryTile extends HomeTile {
  readonly kind: HomeEntryKind
  readonly kindKey: string
  readonly formatKey: string
  readonly at: number
}
