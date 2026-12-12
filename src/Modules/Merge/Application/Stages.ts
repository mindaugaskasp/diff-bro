// The sides of a conflict as the index holds them, and the branches they go
// by when git can say.
export interface Stages {
  readonly ours: string
  readonly theirs: string
  // Null when there is no usable ancestor: both sides added the file.
  readonly ['base']: string | null
  // Empty when git names no branch: a rebase or a cherry-pick.
  readonly oursName: string
  readonly theirsName: string
}
