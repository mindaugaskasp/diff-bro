// What the rest of the app knows that a proposal is held to.
export interface Vocabulary {
  // The languages the editor offers; any other is dropped from a proposal.
  readonly languages: readonly string[]
  readonly maxTagDepth: number
  readonly isTagTooDeep: (tag: string) => boolean
}
