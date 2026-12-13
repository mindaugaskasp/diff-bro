// When and in which language a token resolves: nothing reads either by
// itself.
export interface Clock {
  readonly now?: Date
  readonly locale?: string
}
