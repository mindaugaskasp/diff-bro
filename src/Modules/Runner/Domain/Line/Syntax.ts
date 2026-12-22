export interface Syntax {
  readonly comments: readonly string[]
  readonly block: readonly [string, string] | null
  readonly quotes: readonly string[]
  readonly multilineQuotes: readonly string[]
}
