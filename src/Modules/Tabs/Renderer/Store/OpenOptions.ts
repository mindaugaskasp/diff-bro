export interface OpenOptions {
  readonly ['diffSaved']?: boolean
  readonly entryId?: string | null
  // A blank tab in front is filled rather than left behind.
  readonly ['reuseBlank']?: boolean
  readonly name?: string
  readonly ['transient']?: boolean
}
