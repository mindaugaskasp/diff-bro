// What a row shows a window: never a path.
export interface ConflictRow {
  readonly name: string
  readonly dir: string
  readonly tally: number
  readonly state: 'open' | 'blocked' | 'done'
}
