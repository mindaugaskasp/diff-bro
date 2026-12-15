// One `git` invocation outside any repository: `--version`, or a vector of
// `git config --global`. It resolves and never rejects: unsetting a key that
// is not set exits non-zero, which is nothing done, not a failure.
export type GitConfig = (
  vector: readonly string[]
) => Promise<{ readonly isDone: boolean; readonly output: string }>
