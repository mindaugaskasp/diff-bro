// A row of the list, as main holds it. The path never reaches a window: it
// names a row by its index.
export interface ConflictEntry {
  readonly rel: string
  readonly name: string
  readonly dir: string
  readonly tally: number
  // Open to edit, blocked from being opened as text, or already answered.
  readonly state: 'open' | 'blocked' | 'done'
}
