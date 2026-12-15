export interface Labels {
  readonly leftLabel: string
  readonly rightLabel: string
}

export interface Comparison {
  readonly patch: string
  readonly added: number
  readonly removed: number
}

// A unified diff of two texts with its counts, or null when a side is too long.
export type Differ = (left: string, right: string, labels?: Labels) => Comparison | null
