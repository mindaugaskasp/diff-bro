// What one invocation came to. It resolves and never rejects: a missing
// revision is an answer.
export interface Ran {
  readonly isDone: boolean
  readonly output: string
  readonly complaint: string
}
