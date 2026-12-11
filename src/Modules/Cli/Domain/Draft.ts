// A snippet typed in the terminal, on its way to the app that saves it.
export interface Draft {
  readonly name: string
  readonly language: string
  readonly content: string
  readonly tags: readonly string[]
}
