// A conflict as the view holds it: what each side has in its place, and
// whether it was answered.
export interface Region {
  readonly ours: readonly string[]
  readonly theirs: readonly string[]
  readonly isResolved: boolean
}
