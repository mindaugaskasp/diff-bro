export interface ComposeLanguages {
  // What a body looks like.
  readonly detect: (text: string) => string
  // The language a choice comes to, auto being what was detected.
  readonly resolve: (chosen: string, detected: string) => string
}
