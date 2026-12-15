// What a first-time library holds. A name key and not a name: the seed runs
// at first launch, in whatever language the app started in.
export interface SeedSnippet {
  readonly nameKey: string
  readonly language: string
  readonly tags: readonly string[]
  readonly content: string
}
