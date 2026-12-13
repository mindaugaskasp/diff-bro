// What the sheet opens on: a kept snippet, or a name from the query.
export interface SnippetSeed {
  readonly id?: string | null
  readonly name?: string
  readonly content?: string
  readonly tags?: readonly string[]
  readonly language?: string | undefined
}
